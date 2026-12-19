import {
  ApiError,
  applyFeedback,
  askChat,
  assembleContext,
  attachActionRequest,
  callApi,
  consolidateSession,
  controlNodeAction,
  createCheckpointRequest,
  createSession,
  getChatInfo,
  getCheckpoints,
  getDecisions,
  getDiff,
  getEntity,
  getGlobalConflicts,
  getGlobalEntity,
  getGlobalGraph,
  getGlobalPath,
  getGlobalSources,
  getHistory,
  getInfo,
  getKnowledge,
  getMemories,
  getMessages,
  getMetrics,
  getOutcomeStats,
  getPath,
  getReliability,
  getStateAt,
  getSummaries,
  postMessage,
  putCoreFact,
  recordDecision,
  recordOutcomeRequest,
  searchMemory,
  setVisibility,
  traceOf,
} from "./api";
import {
  clusterMajority,
  matchMemory,
  parseContext,
  settledClusterLeader,
  summarizeClusterStatus,
  truncate,
  wait,
} from "./format";
import type { PromptIntent } from "./prompt-router";
import type {
  CallEnvelope,
  CallTrace,
  ClusterNodeView,
  ContextSnapshot,
  ControlStatus,
  Decision,
  GraphFocus,
  GraphScope,
  InspectorTab,
  KnowledgeGraphData,
  LabResult,
  Message,
  RelatedEntity,
  ReplicationRow,
  Summary,
} from "./types";

export type LabContext = {
  sessionId: string;
  stage: (text: string) => void;
  refreshStatus: () => Promise<ControlStatus>;
  setContextSnapshot: (snapshot: ContextSnapshot) => void;
  showGraph: (focus: GraphFocus) => void;
  showTab: (tab: InspectorTab) => void;
  getLastDecisionId: () => string | null;
  setLastDecisionId: (id: string | null) => void;
};

export type LabIntent = Exclude<
  PromptIntent,
  { type: "chat" } | { type: "newSession" } | { type: "deleteSession" } | { type: "resetCluster" }
>;

let graphNonce = 0;
function nextNonce(): number {
  graphNonce = Math.max(Date.now(), graphNonce + 1);
  return graphNonce;
}

function errorText(error: unknown): string {
  return error instanceof Error ? error.message : String(error);
}

export async function createSessionWithRetry(
  attempts = 30,
  delayMs = 400,
): Promise<string> {
  let lastError: unknown = null;
  for (let i = 0; i < attempts; i += 1) {
    try {
      return await createSession();
    } catch (error) {
      lastError = error;
      const status = error instanceof ApiError ? error.envelope?.status : undefined;
      const retryable = status === undefined || status === 0 || status === 502 || status === 503;
      if (!retryable) throw error;
      await wait(delayMs);
    }
  }
  if (lastError instanceof Error) throw lastError;
  throw new ApiError("Could not create a session because no cluster leader is available yet.");
}

async function waitForMessageEmbedding(
  sessionId: string,
  messageId: string,
  timeoutMs: number,
): Promise<{ ok: boolean; note?: string }> {
  const deadline = Date.now() + timeoutMs;
  let sawMessage = false;
  let lastStatus: string | undefined;
  for (;;) {
    try {
      const messages = await getMessages(sessionId);
      const found = messages.find((message) => message.id === messageId);
      if (found) {
        sawMessage = true;
        lastStatus = found.embeddingStatus;
        if (found.embeddingStatus === "completed") return { ok: true };
        if (found.embeddingStatus === "failed") {
          return {
            ok: false,
            note: "The embedding provider failed for your message, so vector recall may miss it until another write succeeds.",
          };
        }
      }
    } catch {
      // keep polling until the deadline
    }
    if (Date.now() >= deadline) break;
    await wait(250);
  }
  if (!sawMessage) {
    return {
      ok: false,
      note: "Your message was accepted, but it was not visible in working memory before the embedding wait timed out.",
    };
  }
  return {
    ok: false,
    note: `The embedding worker was still ${lastStatus || "pending"} after ${Math.round(timeoutMs / 1000)} seconds. Context was assembled while it was pending.`,
  };
}

async function waitForPendingEmbeddings(sessionId: string, timeoutMs = 8000): Promise<void> {
  const deadline = Date.now() + timeoutMs;
  for (;;) {
    let list: Message[];
    try {
      list = await getMessages(sessionId);
    } catch {
      return;
    }
    const busy = list.some(
      (message) => message.embeddingStatus === "pending" || message.embeddingStatus === "processing",
    );
    if (!busy || Date.now() >= deadline) return;
    await wait(300);
  }
}

function contextSnapshot(
  context: string,
  queryId: string,
  source: string,
): ContextSnapshot {
  return { context, queryId, at: Date.now(), source };
}

function chatDataLengths(text: string): { facts: number; memories: number; recent: number } {
  const parsed = parseContext(text);
  return {
    facts: parsed.facts.length,
    memories: parsed.memories.length,
    recent: parsed.recent.length,
  };
}

export async function runChatIntent(
  intent: { type: "chat"; question: string; compare?: boolean },
  ctx: LabContext,
): Promise<LabResult> {
  const { sessionId } = ctx;
  const compare = Boolean(intent.compare);

  ctx.stage("Saving your message to the session");
  const stored = await postMessage(sessionId, { role: "user", content: intent.question });

  const plainPromise = compare
    ? askChat({ question: intent.question, useContext: false })
    : null;

  ctx.stage("Waiting for the real embedding worker");
  const embedding = await waitForMessageEmbedding(sessionId, stored.messageId, 20000);

  ctx.stage("Assembling token-budgeted context");
  const assembled = await assembleContext(sessionId, `Chat: ${truncate(intent.question, 56)}`);
  ctx.setContextSnapshot(
    contextSnapshot(
      assembled.context,
      assembled.queryId,
      `Chat: ${truncate(intent.question, 48)}`,
    ),
  );
  const lines = chatDataLengths(assembled.context);

  ctx.stage(
    compare
      ? "Calling the real model with and without Substrate"
      : "Calling the real model with Substrate context",
  );
  const memoryPromise = askChat({
    question: intent.question,
    context: assembled.context,
    useContext: true,
  });
  const [memoryResult, plainResult] = await Promise.all([
    memoryPromise,
    plainPromise ?? Promise.resolve(null),
  ]);

  ctx.stage("Saving the assistant reply");
  let replyStored = true;
  const notes: string[] = [];
  if (embedding.note) notes.push(embedding.note);
  try {
    await postMessage(sessionId, { role: "assistant", content: memoryResult.answer });
  } catch (error) {
    replyStored = false;
    notes.push(`The assistant reply was not stored: ${errorText(error)}`);
  }

  return {
    intent: "chat",
    tone: compare ? "blue" : "green",
    title: compare ? "With and without Substrate" : "Answer",
    data: {
      kind: "chat",
      answer: memoryResult.answer,
      plainAnswer: plainResult?.answer,
      compare,
      provider: memoryResult.provider,
      model: memoryResult.model,
      durationMs: memoryResult.duration_ms,
      plainDurationMs: plainResult?.duration_ms,
      memoriesUsed: lines.memories,
      contextLines: lines,
      contextRaw: assembled.context,
      queryId: assembled.queryId,
      memoryStored: true,
      replyStored,
      embeddingNote: notes.length > 0 ? notes.join(" ") : undefined,
    },
  };
}

async function resolveOpenDecision(sessionId: string, ctx: LabContext): Promise<Decision> {
  const decisions = await getDecisions(sessionId);
  if (decisions.length === 0) {
    throw new ApiError(
      'There is no decision to target yet. Record one first with a prompt like "Record decision: Send the renewal reminder".',
    );
  }
  const open = decisions.filter((decision) => decision.status !== "closed");
  if (open.length === 0) {
    throw new ApiError(
      "Every decision already has an outcome. Record a new decision first, then attach the action or outcome.",
    );
  }
  const remembered = ctx.getLastDecisionId();
  const picked = open.find((decision) => decision.id === remembered) || open[open.length - 1];
  if (!picked) throw new ApiError("Could not find an open decision to target.");
  return picked;
}

function clusterCard(
  intent: string,
  title: string,
  body: string | undefined,
  status: ControlStatus,
  tone: LabResult["tone"],
  headlineOverride?: string,
  waitNoteOverride?: string,
): LabResult {
  const summary = summarizeClusterStatus(status);
  return {
    intent,
    tone,
    title,
    body,
    data: {
      kind: "cluster",
      status,
      headline: headlineOverride || summary.headline,
      waitNote: waitNoteOverride || summary.note,
    },
  };
}

const STOP_SETTLE_TIMEOUT_MS = 10000;
const JOIN_SETTLE_TIMEOUT_MS = 20000;
const SETTLE_POLL_MS = 450;

type SettledCluster = {
  status: ControlStatus;
  settled: boolean;
  leader: ClusterNodeView | null;
};

async function waitForLeaderSettled(
  ctx: LabContext,
  timeoutMs: number,
): Promise<SettledCluster> {
  const deadline = Date.now() + timeoutMs;
  let status = await ctx.refreshStatus();
  let previousLeaderId: number | null = null;
  let previousTerm: number | null = null;
  for (;;) {
    const leader = settledClusterLeader(status);
    if (leader && leader.cluster) {
      if (previousLeaderId === leader.id && previousTerm === leader.cluster.term) {
        return { status, settled: true, leader };
      }
      previousLeaderId = leader.id;
      previousTerm = leader.cluster.term;
    } else {
      previousLeaderId = null;
      previousTerm = null;
    }
    const activeCount = status.nodes.filter((node) => node.online || node.running).length;
    if (activeCount < clusterMajority(status) || Date.now() >= deadline) {
      return { status, settled: false, leader: null };
    }
    await wait(SETTLE_POLL_MS);
    status = await ctx.refreshStatus();
  }
}

async function writeThroughFollower(
  intent: "replicationCheck" | "sendFollower",
  messageText: string,
  ctx: LabContext,
): Promise<LabResult> {
  const { sessionId } = ctx;
  const status = await ctx.refreshStatus();
  const online = status.nodes.filter((node) => node.online);
  const leader = online.find((node) => node.cluster?.role === "leader");
  if (!leader) {
    ctx.showTab("cluster");
    return clusterCard(
      intent,
      "No online leader for a write",
      "Raft needs an online leader before a follower can forward a write. Check cluster status, then try again.",
      status,
      "amber",
    );
  }
  const follower = online.find((node) => node.id !== leader.id);
  if (!follower) {
    ctx.showTab("cluster");
    return clusterCard(
      intent,
      "No online follower to write through",
      "Only the leader is online. Start node 2 or node 3 from the Cluster tab, then try this prompt again.",
      status,
      "amber",
    );
  }

  const content =
    intent === "replicationCheck"
      ? `Replication check: probe ${crypto.randomUUID().slice(0, 8)}`
      : messageText.trim();
  if (!content) {
    throw new ApiError(
      "Tell me what to send through the follower, for example: Send through a follower: Remember that the backup contact is Ivo.",
    );
  }
  const messageId = crypto.randomUUID();

  ctx.stage(`Writing through follower node ${follower.id} on port ${follower.port}`);
  const envelope = await callApi(
    "POST",
    `/sessions/${encodeURIComponent(sessionId)}/messages`,
    { id: messageId, role: "user", content },
    { node: follower.id, followRedirects: true },
  );

  ctx.stage("Polling every online node for the replicated message");
  const deadline = Date.now() + 7000;
  const checkedOnline = online.slice();
  let perNode = new Map<number, { hasMessage: boolean; note?: string }>();
  for (;;) {
    const results = await Promise.all(
      checkedOnline.map(async (node): Promise<[number, { hasMessage: boolean; note?: string }]> => {
        try {
          const res = await callApi<{ messages?: Message[] }>(
            "GET",
            `/sessions/${encodeURIComponent(sessionId)}/messages`,
            undefined,
            { node: node.id },
          );
          const hasMessage = Boolean(
            Array.isArray(res.body?.messages) &&
              res.body.messages.some((message) => message.id === messageId),
          );
          return [node.id, { hasMessage, note: undefined }] as const;
        } catch (error) {
          return [node.id, { hasMessage: false, note: errorText(error) }] as const;
        }
      }),
    );
    perNode = new Map(results);
    const allPresent = checkedOnline.every((node) => perNode.get(node.id)?.hasMessage);
    if (allPresent || Date.now() >= deadline) break;
    await wait(400);
  }

  const verified = checkedOnline.every((node) => perNode.get(node.id)?.hasMessage);
  const finalStatus = await ctx.refreshStatus();
  const rows: ReplicationRow[] = finalStatus.nodes.map((node) => {
    const result = perNode.get(node.id);
    return {
      nodeId: node.id,
      online: node.online,
      role: node.cluster?.role || (node.running ? "starting" : "offline"),
      hasMessage: node.online ? Boolean(result?.hasMessage) : false,
      appliedIndex: node.cluster ? node.cluster.last_applied_index : null,
      note: node.online
        ? result?.note
        : node.id === follower.id
          ? "write entry point"
          : "node stopped",
    };
  });

  const hops = envelope.redirects || [];
  const hopText =
    hops.length > 0
      ? `Node ${follower.id} answered ${hops[0]?.status ?? 307} and redirected the write to leader node ${envelope.node_id}.`
      : `Node ${follower.id} accepted the write directly.`;
  const body = verified
    ? `${hopText} The message is present on all ${checkedOnline.length} online nodes.`
    : `${hopText} Not every online node showed the message within 7 seconds. Refresh cluster status or run the check again.`;

  ctx.showTab("cluster");
  return {
    intent,
    tone: verified ? "green" : "amber",
    title:
      intent === "replicationCheck"
        ? verified
          ? "Replication verified"
          : "Replication not confirmed"
        : "Message sent through a follower",
    body,
    trace: traceOf(envelope),
    data: {
      kind: "replication",
      rows,
      hops,
      probeText: content,
      verified,
      leaderId: leader.id,
      probeId: messageId,
    },
  };
}

export async function runLabIntent(intent: LabIntent, ctx: LabContext): Promise<LabResult> {
  const { sessionId } = ctx;

  switch (intent.type) {
    case "help":
      return {
        intent: "help",
        tone: "green",
        title: "What you can try here",
        data: { kind: "help" },
      };

    case "pinFact": {
      ctx.stage("Pinning the core fact");
      const envelope = await putCoreFact(sessionId, intent.fact.trim());
      return {
        intent: "pinFact",
        tone: "green",
        title: "Core fact pinned",
        data: { kind: "fact", fact: intent.fact.trim() },
        trace: traceOf(envelope),
      };
    }

    case "search": {
      ctx.stage(`Embedding the query and searching vectors for "${intent.query}"`);
      const res = await searchMemory(sessionId, intent.query, 8);
      ctx.showTab("context");
      return {
        intent: "search",
        tone: "violet",
        title: "Memory search",
        data: { kind: "search", query: intent.query, results: res.results },
        trace: traceOf(res.envelope),
      };
    }

    case "context": {
      ctx.stage("Assembling context from facts, recalls, and recent turns");
      await waitForPendingEmbeddings(sessionId, 5000);
      const assembled = await assembleContext(sessionId, "Assembled context");
      const parsed = parseContext(assembled.context);
      ctx.setContextSnapshot(contextSnapshot(assembled.context, assembled.queryId, "Assembled context"));
      ctx.showTab("context");
      return {
        intent: "context",
        tone: "green",
        title: "Assembled context",
        data: {
          kind: "context",
          snapshot: contextSnapshot(assembled.context, assembled.queryId, "Assembled context"),
          parsed,
        },
        trace: traceOf(assembled.envelope),
      };
    }

    case "graph": {
      const scope: GraphScope = intent.scope;
      ctx.stage(scope === "global" ? "Loading global memory graph" : "Loading session knowledge graph");
      const graph: KnowledgeGraphData =
        scope === "global" ? await getGlobalGraph() : await getKnowledge(sessionId);
      let conflictCount: number | undefined;
      if (scope === "global") {
        try {
          conflictCount = (await getGlobalConflicts()).conflicts.length;
        } catch {
          conflictCount = undefined;
        }
      }
      ctx.showGraph({ scope, selected: null, nonce: nextNonce() });
      ctx.showTab("graph");
      return {
        intent: "graph",
        tone: "violet",
        title: scope === "global" ? "Global knowledge graph" : "Session knowledge graph",
        data: { kind: "graph", scope, graph, conflictCount },
      };
    }

    case "entity": {
      const scope = intent.scope;
      ctx.stage(`Inspecting ${intent.name}`);
      let related: RelatedEntity[] = [];
      let sources: string[] | undefined;
      let trace: CallTrace | undefined;
      try {
        if (scope === "global") {
          const res = await getGlobalEntity(intent.name);
          related = res.related;
          trace = traceOf(res.envelope);
          try {
            sources = (await getGlobalSources(intent.name)).sources;
          } catch {
            sources = [];
          }
        } else {
          const res = await getEntity(sessionId, intent.name);
          related = res.related;
          trace = traceOf(res.envelope);
        }
      } catch (error) {
        if (error instanceof ApiError && error.envelope?.status === 404) {
          throw new ApiError(
            `No entity named "${intent.name}" is in this session's knowledge graph yet. Real extraction runs in the background after messages are written, so try again in a moment.`,
            error.envelope,
          );
        }
        throw error;
      }
      ctx.showGraph({ scope, selected: intent.name, nonce: nextNonce() });
      ctx.showTab("graph");
      return {
        intent: "entity",
        tone: related.length > 0 ? "violet" : "neutral",
        title: `Entity: ${intent.name}`,
        data: { kind: "entity", scope, name: intent.name, related, sources },
        trace,
      };
    }

    case "path": {
      const scope = intent.scope;
      ctx.stage(`Searching the ${scope} graph for a path`);
      const res =
        scope === "global"
          ? await getGlobalPath(intent.from, intent.to)
          : await getPath(sessionId, intent.from, intent.to);
      const path = res.path || [];
      let graph: KnowledgeGraphData = { entities: [], edges: [] };
      try {
        graph = scope === "global" ? await getGlobalGraph() : await getKnowledge(sessionId);
      } catch {
        // visualization is best effort; the path card still explains the result
      }
      ctx.showGraph({ scope, selected: null, path, nonce: nextNonce() });
      ctx.showTab("graph");
      return {
        intent: "path",
        tone: path.length > 0 ? "green" : "amber",
        title: `Path: ${intent.from} to ${intent.to}`,
        body:
          path.length > 0
            ? undefined
            : `No directed path from "${intent.from}" to "${intent.to}" in the ${scope} graph.`,
        data: { kind: "path", scope, from: intent.from, to: intent.to, path, graph },
        trace: traceOf(res.envelope),
      };
    }

    case "sources": {
      ctx.stage(`Loading provenance for ${intent.entity}`);
      const res = await getGlobalSources(intent.entity);
      ctx.showTab("graph");
      return {
        intent: "sources",
        tone: res.sources.length > 0 ? "violet" : "neutral",
        title: `Sources: ${intent.entity}`,
        data: { kind: "sources", entity: intent.entity, sources: res.sources },
        trace: traceOf(res.envelope),
      };
    }

    case "conflicts": {
      ctx.stage("Checking global memory for conflicting relationships");
      const res = await getGlobalConflicts();
      ctx.showTab("graph");
      return {
        intent: "conflicts",
        tone: res.conflicts.length > 0 ? "amber" : "green",
        title: "Global conflicts",
        data: { kind: "conflicts", conflicts: res.conflicts },
        trace: traceOf(res.envelope),
      };
    }

    case "share":
    case "private": {
      const visibility = intent.type === "share" ? "Shared" : "Private";
      ctx.stage(visibility === "Shared" ? "Sharing this session's graph" : "Setting this session to private");
      const envelope = await setVisibility(sessionId, visibility);
      ctx.showTab("graph");
      return {
        intent: intent.type,
        tone: visibility === "Shared" ? "green" : "neutral",
        title: visibility === "Shared" ? "Session shared" : "Session set to private",
        data: { kind: "visibility", visibility },
        trace: traceOf(envelope),
      };
    }

    case "feedback": {
      ctx.stage("Assembling a fresh context for a valid query id");
      await waitForPendingEmbeddings(sessionId, 6000);
      const assembled = await assembleContext(sessionId, "Feedback query");
      ctx.setContextSnapshot(contextSnapshot(assembled.context, assembled.queryId, "Feedback query"));
      const memories = await getMemories(sessionId);
      const match = matchMemory(intent.target, memories);
      if (!match.memory) {
        throw new ApiError(
          `No memory matched "${intent.target}". Teach a memory first with a message like "Remember that ...", then send feedback again.`,
        );
      }
      const memory = match.memory;
      const before = memory.score;
      let applied = 0;
      let lastEnvelope: CallEnvelope | null = null;
      for (let i = 0; i < intent.count; i += 1) {
        ctx.stage(
          `Applying ${intent.signal} feedback ${i + 1} of ${intent.count} (EMA learning step)`,
        );
        const res = await applyFeedback(sessionId, {
          queryId: assembled.queryId,
          outcome: intent.signal,
          memoryId: memory.memory_id,
          signal: intent.signal,
        });
        applied += res.applied;
        lastEnvelope = res.envelope;
      }
      const afterMemories = await getMemories(sessionId);
      const after =
        afterMemories.find((item) => item.memory_id === memory.memory_id)?.score ?? before;
      ctx.showTab("learning");
      return {
        intent: "feedback",
        tone: intent.signal === "positive" ? "green" : "amber",
        title: `${intent.signal === "positive" ? "Positive" : "Negative"} feedback applied`,
        data: {
          kind: "feedback",
          memory: { memory_id: memory.memory_id, text: memory.text },
          signal: intent.signal,
          count: intent.count,
          before,
          after,
          applied,
        },
        trace: lastEnvelope ? traceOf(lastEnvelope) : undefined,
      };
    }

    case "decision": {
      ctx.stage("Assembling context so the decision links retrieved memories");
      await waitForPendingEmbeddings(sessionId, 6000);
      const assembled = await assembleContext(sessionId, "Decision context");
      ctx.setContextSnapshot(contextSnapshot(assembled.context, assembled.queryId, "Decision context"));
      const recorded = await recordDecision(sessionId, {
        choice: intent.choice,
        confidence: intent.confidence,
        queryId: assembled.queryId,
        context: assembled.context,
      });
      if (!recorded.decisionId) {
        throw new ApiError("Decision creation returned no id.", recorded.envelope);
      }
      ctx.setLastDecisionId(recorded.decisionId);
      let linkedMemories = parseContext(assembled.context).memories.length;
      try {
        const decisions = await getDecisions(sessionId);
        const found = decisions.find((decision) => decision.id === recorded.decisionId);
        if (found) linkedMemories = found.memory_ids.length;
      } catch {
        // keep the context-derived estimate
      }
      ctx.showTab("learning");
      return {
        intent: "decision",
        tone: "blue",
        title: "Decision recorded",
        data: {
          kind: "decision",
          decisionId: recorded.decisionId,
          choice: intent.choice,
          confidence: intent.confidence ?? 0.5,
          linkedMemories,
          status: "open",
        },
        trace: traceOf(recorded.envelope),
      };
    }

    case "action": {
      ctx.stage("Finding the latest open decision");
      const target = await resolveOpenDecision(sessionId, ctx);
      ctx.stage("Attaching the action to the decision");
      const envelope = await attachActionRequest(sessionId, target.id, {
        kind: intent.kind,
        detail: intent.detail,
      });
      ctx.setLastDecisionId(target.id);
      ctx.showTab("learning");
      return {
        intent: "action",
        tone: "blue",
        title: "Action attached",
        data: {
          kind: "action",
          decisionId: target.id,
          decisionChoice: target.choice,
          actionKind: intent.kind,
          detail: intent.detail,
        },
        trace: traceOf(envelope),
      };
    }

    case "outcome": {
      ctx.stage("Finding the latest open decision");
      const target = await resolveOpenDecision(sessionId, ctx);
      ctx.stage("Recording the outcome and reweighting linked memories");
      const input: { success: boolean; note?: string; profit?: number } = {
        success: intent.success,
      };
      if (intent.note && intent.note.trim()) input.note = intent.note.trim();
      if (typeof intent.profit === "number" && Number.isFinite(intent.profit)) {
        input.profit = intent.profit;
      }
      const res = await recordOutcomeRequest(sessionId, target.id, input);
      ctx.setLastDecisionId(null);
      ctx.showTab("learning");
      return {
        intent: "outcome",
        tone: intent.success ? "green" : "red",
        title: `Outcome recorded: ${intent.success ? "success" : "failure"}`,
        data: {
          kind: "outcome",
          decisionId: target.id,
          decisionChoice: target.choice,
          success: intent.success,
          note: intent.note,
          profit: input.profit,
          reweighted: res.reweighted,
        },
        trace: traceOf(res.envelope),
      };
    }

    case "decisions":
    case "reliability": {
      ctx.stage("Loading decisions, reliability, and outcome stats");
      const [decisions, reliability, memories, outcomeStats] = await Promise.all([
        getDecisions(sessionId),
        getReliability(sessionId),
        getMemories(sessionId),
        getOutcomeStats(),
      ]);
      const memoryTexts: Record<string, string> = {};
      for (const memory of memories) memoryTexts[memory.memory_id] = memory.text;
      ctx.showTab("learning");
      if (intent.type === "decisions") {
        return {
          intent: "decisions",
          tone: "blue",
          title: "Decision log",
          data: { kind: "decisions", decisions, reliability, memoryTexts, outcomeStats },
        };
      }
      return {
        intent: "reliability",
        tone: "violet",
        title: "Memory reliability",
        data: { kind: "reliability", reliability, memoryTexts, outcomeStats, decisions },
      };
    }

    case "summarize": {
      ctx.stage("Checking working memory and summary threshold");
      await waitForPendingEmbeddings(sessionId, 4000);
      const [messagesBefore, storedBefore, info] = await Promise.all([
        getMessages(sessionId),
        getSummaries(sessionId),
        getInfo(),
      ]);
      const messageCount = messagesBefore.length;
      const threshold = info.config.consolidation_threshold;
      const windowSize = info.config.consolidation_target_window;
      const latestExisting = storedBefore[storedBefore.length - 1] || null;
      if (messageCount <= threshold) {
        if (latestExisting) {
          return {
            intent: "summarize",
            tone: "blue",
            title: "Summary already exists",
            data: {
              kind: "summary",
              summary: latestExisting,
              status: "existing",
              messageCount,
              threshold,
              window: windowSize,
            },
          };
        }
        return {
          intent: "summarize",
          tone: "amber",
          title: "Not enough messages to summarize yet",
          body: `Consolidation needs more than ${threshold} working messages before it runs. This session has ${messageCount}. Chat a few more turns, then ask again.`,
          data: {
            kind: "summary",
            summary: null,
            status: "not_enough",
            messageCount,
            threshold,
            window: windowSize,
          },
        };
      }
      ctx.stage("Asking the real summarizer to compact older turns");
      await consolidateSession(sessionId);
      const existingIds = new Set(storedBefore.map((item) => item.id));
      const deadline = Date.now() + 25000;
      let created: Summary | null = null;
      for (;;) {
        await wait(700);
        let list: Summary[] = [];
        try {
          list = await getSummaries(sessionId);
        } catch {
          // keep polling until the deadline
        }
        const fresh = list.find((item) => !existingIds.has(item.id));
        if (fresh) {
          created = fresh;
          break;
        }
        if (Date.now() >= deadline) break;
      }
      if (created) {
        ctx.showTab("context");
        return {
          intent: "summarize",
          tone: "green",
          title: "Summary created",
          data: {
            kind: "summary",
            summary: created,
            status: "created",
            messageCount,
            threshold,
            window: windowSize,
          },
        };
      }
      return {
        intent: "summarize",
        tone: "amber",
        title: "Summarizer is still working",
        body:
          'The consolidation job was accepted, but the real summarizer did not finish within 25 seconds. Try "Show summaries" in a moment.',
        data: {
          kind: "summary",
          summary: latestExisting,
          status: "timeout",
          messageCount,
          threshold,
          window: windowSize,
        },
      };
    }

    case "summaries": {
      ctx.stage("Loading summaries");
      const [summaries, messages, info] = await Promise.all([
        getSummaries(sessionId),
        getMessages(sessionId),
        getInfo(),
      ]);
      ctx.showTab("context");
      return {
        intent: "summaries",
        tone: "green",
        title: "Summaries",
        data: {
          kind: "summaries",
          summaries,
          messageCount: messages.length,
          threshold: info.config.consolidation_threshold,
          window: info.config.consolidation_target_window,
        },
      };
    }

    case "checkpoint": {
      const name =
        intent.name.trim() ||
        `checkpoint-${new Date().toISOString().slice(11, 19).replace(/:/g, "")}`;
      ctx.stage(`Creating checkpoint "${name}"`);
      const res = await createCheckpointRequest(sessionId, {
        name,
        atIndex: intent.atIndex,
      });
      return {
        intent: "checkpoint",
        tone: "blue",
        title: "Checkpoint created",
        data: { kind: "checkpoint", checkpoint: res.checkpoint },
        trace: traceOf(res.envelope),
      };
    }

    case "checkpoints": {
      ctx.stage("Loading checkpoints");
      const checkpoints = await getCheckpoints(sessionId);
      return {
        intent: "checkpoints",
        tone: checkpoints.length > 0 ? "blue" : "neutral",
        title: "Checkpoints",
        data: { kind: "checkpoints", checkpoints },
      };
    }

    case "state": {
      const label = intent.checkpoint
        ? `checkpoint "${intent.checkpoint}"`
        : `index ${intent.index ?? 0}`;
      ctx.stage(`Reconstructing session state at ${label}`);
      let res: Awaited<ReturnType<typeof getStateAt>>;
      try {
        res = await getStateAt(
          sessionId,
          intent.checkpoint !== undefined
            ? { checkpoint: intent.checkpoint }
            : { index: intent.index },
        );
      } catch (error) {
        if (error instanceof ApiError && error.envelope?.status === 404 && intent.checkpoint) {
          throw new ApiError(
            `Checkpoint "${intent.checkpoint}" was not found. Ask "Show checkpoints" to list the names in this session.`,
            error.envelope,
          );
        }
        throw error;
      }
      return {
        intent: "state",
        tone: "blue",
        title: `State at ${label}`,
        data: { kind: "state", label, state: res.state },
        trace: traceOf(res.envelope),
      };
    }

    case "diff": {
      ctx.stage(`Diffing session state from index ${intent.from} to ${intent.to}`);
      const res = await getDiff(sessionId, intent.from, intent.to);
      return {
        intent: "diff",
        tone: "blue",
        title: `Diff from ${intent.from} to ${intent.to}`,
        data: { kind: "diff", from: intent.from, to: intent.to, diff: res.diff },
        trace: traceOf(res.envelope),
      };
    }

    case "history": {
      ctx.stage("Reading the session's Raft history");
      const res = await getHistory(sessionId);
      const lastIndex = res.entries.reduce((max, entry) => Math.max(max, entry.index), 0);
      return {
        intent: "history",
        tone: res.entries.length > 0 ? "blue" : "neutral",
        title: "Session history",
        data: { kind: "history", entries: res.entries, lastIndex },
        trace: traceOf(res.envelope),
      };
    }

    case "metrics": {
      ctx.stage("Scraping Prometheus metrics from a node");
      const res = await getMetrics();
      ctx.showTab("metrics");
      return {
        intent: "metrics",
        tone: "green",
        title: "Prometheus metrics",
        data: { kind: "metrics", text: res.text },
        trace: traceOf(res.envelope),
      };
    }

    case "info": {
      ctx.stage("Reading providers and runtime configuration");
      const [info, chat] = await Promise.all([getInfo(), getChatInfo()]);
      return {
        intent: "info",
        tone: "neutral",
        title: "Runtime info",
        data: { kind: "info", info, chat },
      };
    }

    case "clusterStatus": {
      ctx.stage("Reading status from the control server");
      const status = await ctx.refreshStatus();
      ctx.showTab("cluster");
      return clusterCard("clusterStatus", "Cluster status", undefined, status, summarizeClusterStatus(status).tone);
    }

    case "clusterLogs": {
      ctx.stage("Reading captured node logs");
      const status = await ctx.refreshStatus();
      ctx.showTab("cluster");
      return {
        intent: "clusterLogs",
        tone: "neutral",
        title: "Cluster logs",
        data: { kind: "logs", entries: status.logs || [] },
      };
    }

    case "stopLeader": {
      const before = await ctx.refreshStatus();
      const online = before.nodes.filter((node) => node.online);
      const leader = online.find((node) => node.cluster?.role === "leader");
      if (!leader) {
        ctx.showTab("cluster");
        return clusterCard(
          "stopLeader",
          "No online leader to stop",
          online.length >= 2
            ? "A majority is online, so an election may be finishing. Check cluster status and try again."
            : "Start at least two nodes so Raft can elect a leader.",
          before,
          "amber",
        );
      }
      ctx.stage(`Stopping leader node ${leader.id} on port ${leader.port}`);
      await controlNodeAction(leader.id, "stop");
      ctx.stage("Waiting for the remaining majority to elect a new leader");
      const settled = await waitForLeaderSettled(ctx, STOP_SETTLE_TIMEOUT_MS);
      const after = settled.status;
      const summary = summarizeClusterStatus(after);
      const newLeader = settled.settled ? settled.leader : null;
      ctx.showTab("cluster");
      const body = newLeader
        ? `Node ${leader.id} is down. The surviving majority elected node ${newLeader.id} at term ${newLeader.cluster?.term ?? "?"}, so writes keep flowing.`
        : `Node ${leader.id} is down, but the remaining nodes have not settled on a consistent leader yet. Refresh cluster status in a moment.`;
      return {
        intent: "stopLeader",
        tone: newLeader ? "green" : "amber",
        title: `Stopped leader node ${leader.id}`,
        body,
        data: {
          kind: "cluster",
          status: after,
          headline: newLeader
            ? `New leader: node ${newLeader.id} at term ${newLeader.cluster?.term ?? "?"}.`
            : summary.headline,
          waitNote: summary.note,
        },
      };
    }

    case "restartLeader": {
      const before = await ctx.refreshStatus();
      const leader = before.nodes
        .filter((node) => node.online)
        .find((node) => node.cluster?.role === "leader");
      if (!leader) {
        ctx.showTab("cluster");
        return clusterCard(
          "restartLeader",
          "No online leader to restart",
          "Wait for an election, or start node 1, 2, or 3 from the Cluster tab.",
          before,
          "amber",
        );
      }
      ctx.stage(`Restarting leader node ${leader.id} on port ${leader.port}`);
      await controlNodeAction(leader.id, "restart");
      ctx.stage("Waiting for the cluster to settle");
      const settled = await waitForLeaderSettled(ctx, JOIN_SETTLE_TIMEOUT_MS);
      const after = settled.status;
      const summary = summarizeClusterStatus(after);
      const newLeader = settled.settled ? settled.leader : null;
      ctx.showTab("cluster");
      const kept = newLeader && newLeader.id === leader.id;
      return {
        intent: "restartLeader",
        tone: newLeader ? summary.tone : "amber",
        title: `Restarted leader node ${leader.id}`,
        body: newLeader
          ? kept
            ? `Node ${leader.id} came back healthy and leads again at term ${newLeader.cluster?.term ?? "?"}.`
            : `Node ${leader.id} is back online. The cluster elected node ${newLeader.id} at term ${newLeader.cluster?.term ?? "?"}.`
          : `Node ${leader.id} restarted, but the cluster has not settled on one consistent leader yet. Refresh cluster status in a moment.`,
        data: {
          kind: "cluster",
          status: after,
          headline: summary.headline,
          waitNote: summary.note,
        },
      };
    }

    case "stopNode":
    case "startNode":
    case "restartNode": {
      const { id } = intent;
      const before = await ctx.refreshStatus();
      const target = before.nodes.find((node) => node.id === id);
      if (!target) {
        throw new ApiError(
          `Node ${id} does not exist. This playground cluster has nodes 1, 2, and 3.`,
        );
      }
      if (intent.type === "stopNode") {
        if (!target.online && !target.running) {
          ctx.showTab("cluster");
          return clusterCard(
            "stopNode",
            `Node ${id} is already stopped`,
            "Start it from the Cluster tab or with a prompt like \"Start node 2\".",
            before,
            summarizeClusterStatus(before).tone,
          );
        }
        ctx.stage(`Stopping node ${id} on port ${target.port}`);
        await controlNodeAction(id, "stop");
        ctx.stage("Checking cluster health after the stop");
        const settled = await waitForLeaderSettled(ctx, STOP_SETTLE_TIMEOUT_MS);
        const after = settled.status;
        ctx.showTab("cluster");
        const summary = summarizeClusterStatus(after);
        const onlineCount = after.nodes.filter((node) => node.online).length;
        const body = settled.settled
          ? summary.note || summary.headline
          : onlineCount < clusterMajority(after)
            ? `Node ${id} is stopped. Only ${onlineCount} of ${after.nodes.length} nodes are online, so Raft has no majority. Start a node to restore quorum.`
            : `Node ${id} is stopped, but the remaining nodes have not settled on a consistent leader yet. Refresh cluster status in a moment.`;
        return clusterCard(
          "stopNode",
          `Stopped node ${id}`,
          body,
          after,
          settled.settled ? summary.tone : onlineCount < clusterMajority(after) ? "red" : "amber",
        );
      }
      if (intent.type === "startNode") {
        if (target.online) {
          ctx.showTab("cluster");
          return clusterCard(
            "startNode",
            `Node ${id} is already online`,
            "Stop it first if you want to test the start action.",
            before,
            summarizeClusterStatus(before).tone,
          );
        }
        ctx.stage(`Starting node ${id} on port ${target.port}`);
        await controlNodeAction(id, "start");
        ctx.stage(`Waiting for node ${id} to rejoin the Raft group`);
        const settled = await waitForLeaderSettled(ctx, JOIN_SETTLE_TIMEOUT_MS);
        const after = settled.status;
        ctx.showTab("cluster");
        const summary = summarizeClusterStatus(after);
        const targetAfter = after.nodes.find((node) => node.id === id);
        const joined = Boolean(targetAfter?.online);
        const body =
          settled.settled && joined
            ? `Node ${id} is healthy and back in the Raft group: node ${settled.leader?.id ?? "?"} leads at term ${settled.leader?.cluster?.term ?? "?"}.`
            : joined
              ? `Node ${id} is online, but the cluster is still converging on one leader and log position. Refresh cluster status in a moment.`
              : targetAfter?.running
                ? "The process started, but it has not reported cluster health yet. Refresh cluster status in a moment."
                : "The node is not running after the start request. Check the cluster logs, then try again.";
        const tone =
          settled.settled && joined
            ? summary.tone
            : joined || targetAfter?.running
              ? "amber"
              : "red";
        return clusterCard("startNode", `Started node ${id}`, body, after, tone);
      }
      ctx.stage(`Restarting node ${id} on port ${target.port}`);
      await controlNodeAction(id, "restart");
      ctx.stage(`Waiting for node ${id} to rejoin the Raft group`);
      const settled = await waitForLeaderSettled(ctx, JOIN_SETTLE_TIMEOUT_MS);
      const after = settled.status;
      ctx.showTab("cluster");
      const summary = summarizeClusterStatus(after);
      const targetAfter = after.nodes.find((node) => node.id === id);
      const joined = Boolean(targetAfter?.online);
      const body =
        settled.settled && joined
          ? `Node ${id} restarted and agrees with the Raft group: node ${settled.leader?.id ?? "?"} leads at term ${settled.leader?.cluster?.term ?? "?"}.`
          : joined
            ? `Node ${id} is online after the restart, but the cluster is still converging on one leader and log position. Refresh cluster status in a moment.`
            : targetAfter?.running
              ? "The node restarted, but it has not reported cluster health yet. Refresh cluster status in a moment."
              : "The node is not running after the restart. Check the cluster logs, then try again.";
      const tone =
        settled.settled && joined
          ? summary.tone
          : joined || targetAfter?.running
            ? "amber"
            : "red";
      return clusterCard("restartNode", `Restarted node ${id}`, body, after, tone);
    }

    case "replicationCheck":
      return writeThroughFollower("replicationCheck", "", ctx);

    case "sendFollower":
      return writeThroughFollower("sendFollower", intent.text, ctx);

    default: {
      const exhaustive: never = intent;
      void exhaustive;
      throw new ApiError("That prompt action is not supported in this build.");
    }
  }
}
