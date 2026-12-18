import type {
  AgentStat,
  CallEnvelope,
  CallTrace,
  ChatInfo,
  Checkpoint,
  ChoiceStat,
  Conflict,
  ControlStatus,
  Decision,
  HistoryEntry,
  KnowledgeGraphData,
  Memory,
  Message,
  OutcomeStats,
  PathEdge,
  ProvidersInfo,
  ReconstructedState,
  RelatedEntity,
  ReliabilityRow,
  SearchResult,
  StateDiff,
  Summary,
  Visibility,
} from "./types";

const NODE_IDS = [1, 2, 3];
let preferredNode = 1;

export class ApiError extends Error {
  envelope?: CallEnvelope;
  constructor(message: string, envelope?: CallEnvelope) {
    super(message);
    this.name = "ApiError";
    this.envelope = envelope;
  }
}

export function setPreferredNode(node: number) {
  if (NODE_IDS.includes(node)) preferredNode = node;
}

export function pickNodeFromStatus(status: ControlStatus): number {
  const online = status.nodes.filter((node) => node.online);
  const leader = online.find((node) => node.cluster?.role === "leader");
  if (leader) return leader.id;
  if (online[0]) return online[0].id;
  return 1;
}

function applyStatusHint(status: ControlStatus) {
  if (status.nodes.some((node) => node.online)) {
    setPreferredNode(pickNodeFromStatus(status));
  }
}

async function rawCall(input: {
  node: number;
  method: string;
  path: string;
  body?: unknown;
  query?: Record<string, string | number | boolean | null | undefined>;
  followRedirects?: boolean;
}): Promise<CallEnvelope> {
  let res: Response;
  try {
    res = await fetch("/playground/api/call", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify(input),
      cache: "no-store",
    });
  } catch (error) {
    return {
      ok: false,
      status: 0,
      node_id: input.node,
      port: 0,
      redirects: [],
      duration_ms: 0,
      error: error instanceof Error ? error.message : "Network request failed",
      body: null,
    };
  }
  try {
    return (await res.json()) as CallEnvelope;
  } catch {
    return {
      ok: false,
      status: res.status,
      node_id: input.node,
      port: 0,
      redirects: [],
      duration_ms: 0,
      error: `Unexpected proxy response (${res.status})`,
      body: null,
    };
  }
}

export function errorMessage(envelope: CallEnvelope): string {
  if (envelope.error) return envelope.error;
  const body = envelope.body as { error?: unknown; detail?: unknown } | null;
  if (body && typeof body === "object") {
    if (typeof body.error === "string" && body.error) return body.error;
    if (typeof body.detail === "string" && body.detail) return body.detail;
  }
  if (typeof envelope.body === "string" && envelope.body.trim()) {
    return envelope.body.trim().slice(0, 240);
  }
  if (envelope.status === 0) return "The cluster node did not respond";
  return `Request failed with status ${envelope.status}`;
}

export function traceOf(envelope: CallEnvelope): CallTrace {
  return {
    nodeId: envelope.node_id,
    port: envelope.port,
    redirects: envelope.redirects,
    durationMs: envelope.duration_ms,
    status: envelope.status,
  };
}

type CallOptions = {
  node?: number;
  query?: Record<string, string | number | boolean | null | undefined>;
  followRedirects?: boolean;
};

export async function callApi<T = unknown>(
  method: string,
  path: string,
  body?: unknown,
  opts: CallOptions = {},
): Promise<CallEnvelope<T>> {
  const explicit = opts.node !== undefined;
  const candidates = explicit
    ? [opts.node as number]
    : [preferredNode, ...NODE_IDS.filter((id) => id !== preferredNode)];

  let last: CallEnvelope | null = null;
  for (const node of candidates) {
    const envelope = await rawCall({
      node,
      method,
      path,
      body,
      query: opts.query,
      followRedirects: opts.followRedirects,
    });
    last = envelope;
    if (!explicit && envelope.status === 0) {
      continue;
    }
    if (!envelope.ok) {
      throw new ApiError(errorMessage(envelope), envelope);
    }
    if (!explicit) setPreferredNode(node);
    return envelope as CallEnvelope<T>;
  }
  const failed = last || {
    ok: false,
    status: 0,
    node_id: preferredNode,
    port: 0,
    redirects: [],
    duration_ms: 0,
    error: "No cluster node reachable",
    body: null,
  };
  throw new ApiError(errorMessage(failed), failed);
}

function qs(params: Record<string, string | number | boolean | null | undefined>) {
  return params;
}

function sessionPath(sessionId: string, suffix: string): string {
  return `/sessions/${encodeURIComponent(sessionId)}${suffix}`;
}

export async function getControlStatus(): Promise<ControlStatus> {
  let res: Response;
  try {
    res = await fetch("/playground/api/control/status", { cache: "no-store" });
  } catch (error) {
    throw new ApiError(
      error instanceof Error ? error.message : "Playground runner is not reachable",
    );
  }
  let data: unknown = null;
  try {
    data = await res.json();
  } catch {
    // handled below
  }
  if (!res.ok) {
    const message =
      data && typeof data === "object" && "error" in data
        ? String((data as { error: unknown }).error)
        : `Control server returned ${res.status}`;
    throw new ApiError(message);
  }
  const status = data as ControlStatus;
  applyStatusHint(status);
  return status;
}

export async function controlNodeAction(
  nodeId: number,
  action: "start" | "stop" | "restart",
): Promise<{ ok: boolean; node: number; state: string }> {
  const res = await fetch(`/playground/api/control/nodes/${nodeId}/${action}`, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: "{}",
    cache: "no-store",
  });
  let data: unknown = null;
  try {
    data = await res.json();
  } catch {
    // handled below
  }
  if (!res.ok) {
    const error =
      data && typeof data === "object" && "error" in data
        ? String((data as { error: unknown }).error)
        : `Node ${nodeId} ${action} failed`;
    throw new ApiError(error);
  }
  return data as { ok: boolean; node: number; state: string };
}

export async function resetCluster(): Promise<{ ok: boolean }> {
  const res = await fetch("/playground/api/control/reset", {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: "{}",
    cache: "no-store",
  });
  let data: unknown = null;
  try {
    data = await res.json();
  } catch {
    // handled below
  }
  if (!res.ok) {
    const error =
      data && typeof data === "object" && "error" in data
        ? String((data as { error: unknown }).error)
        : "Cluster reset failed";
    throw new ApiError(error);
  }
  return data as { ok: boolean };
}

export async function createSession(): Promise<string> {
  const env = await callApi<{ session_id: string }>("POST", "/sessions", {});
  if (!env.body || typeof env.body.session_id !== "string") {
    throw new ApiError("Session creation returned no id", env);
  }
  return env.body.session_id;
}

export async function deleteSessionRequest(sessionId: string): Promise<void> {
  await callApi("DELETE", sessionPath(sessionId, ""), undefined);
}

export async function getInfo(): Promise<ProvidersInfo> {
  const env = await callApi<ProvidersInfo>("GET", "/info");
  if (!env.body) throw new ApiError("Info response was empty", env);
  return env.body;
}

export async function getChatInfo(): Promise<ChatInfo> {
  let res: Response;
  try {
    res = await fetch("/playground/api/chat", { cache: "no-store" });
  } catch {
    return { ready: false, provider: null, model: null, reason: "Chat status unavailable" };
  }
  if (!res.ok) {
    return { ready: false, provider: null, model: null, reason: "Chat status unavailable" };
  }
  return (await res.json()) as ChatInfo;
}

export async function askChat(input: {
  question: string;
  context?: string;
  useContext?: boolean;
}): Promise<{ answer: string; provider: string; model: string; duration_ms: number }> {
  let res: Response;
  try {
    res = await fetch("/playground/api/chat", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({
        question: input.question,
        context: input.context,
        use_context: input.useContext !== false,
      }),
      cache: "no-store",
    });
  } catch (error) {
    throw new ApiError(error instanceof Error ? error.message : "Chat request failed");
  }
  let data: unknown = null;
  try {
    data = await res.json();
  } catch {
    // handled below
  }
  if (!res.ok) {
    const message =
      data && typeof data === "object" && "error" in data
        ? String((data as { error: unknown }).error)
        : `Chat request failed (${res.status})`;
    throw new ApiError(message);
  }
  const parsed = data as {
    answer?: string;
    provider?: string;
    model?: string;
    duration_ms?: number;
  };
  if (typeof parsed.answer !== "string" || !parsed.answer.trim()) {
    throw new ApiError("Chat provider returned an empty answer");
  }
  return {
    answer: parsed.answer,
    provider: parsed.provider || "model",
    model: parsed.model || "",
    duration_ms: parsed.duration_ms || 0,
  };
}

export async function postMessage(
  sessionId: string,
  message: { id?: string; role: "user" | "assistant" | "system"; content: string },
): Promise<{ envelope: CallEnvelope; messageId: string }> {
  const id = message.id || crypto.randomUUID();
  const envelope = await callApi(
    "POST",
    sessionPath(sessionId, "/messages"),
    { id, role: message.role, content: message.content },
  );
  return { envelope, messageId: id };
}

export async function getMessages(sessionId: string): Promise<Message[]> {
  const env = await callApi<{ messages: Message[] }>(
    "GET",
    sessionPath(sessionId, "/messages"),
  );
  return Array.isArray(env.body?.messages) ? env.body.messages : [];
}

export async function getMemories(sessionId: string): Promise<Memory[]> {
  const env = await callApi<{ memories: Memory[] }>(
    "GET",
    sessionPath(sessionId, "/memories"),
  );
  return Array.isArray(env.body?.memories) ? env.body.memories : [];
}

export async function getCoreFacts(sessionId: string): Promise<string[]> {
  const env = await callApi<{ facts?: string[] }>(
    "GET",
    sessionPath(sessionId, "/core-memory"),
  );
  return Array.isArray(env.body?.facts) ? env.body.facts : [];
}

export async function putCoreFact(sessionId: string, fact: string): Promise<CallEnvelope> {
  return callApi("PUT", sessionPath(sessionId, "/core-memory"), { fact });
}

export async function assembleContext(
  sessionId: string,
  source: string,
): Promise<{ context: string; queryId: string; envelope: CallEnvelope }> {
  const env = await callApi<{ context: string; query_id: string }>(
    "GET",
    sessionPath(sessionId, "/context"),
  );
  const context = typeof env.body?.context === "string" ? env.body.context : "";
  const queryId = typeof env.body?.query_id === "string" ? env.body.query_id : "";
  return { context, queryId, envelope: env };
}

export async function searchMemory(
  sessionId: string,
  query: string,
  topK = 8,
): Promise<{ results: SearchResult[]; envelope: CallEnvelope }> {
  const env = await callApi<{ results: SearchResult[] }>(
    "POST",
    sessionPath(sessionId, "/search"),
    { query, top_k: topK },
  );
  return {
    results: Array.isArray(env.body?.results) ? env.body.results : [],
    envelope: env,
  };
}

export async function getKnowledge(sessionId: string): Promise<KnowledgeGraphData> {
  const env = await callApi<KnowledgeGraphData>(
    "GET",
    sessionPath(sessionId, "/knowledge"),
  );
  return {
    entities: Array.isArray(env.body?.entities) ? env.body.entities : [],
    edges: Array.isArray(env.body?.edges) ? env.body.edges : [],
  };
}

export async function getEntity(
  sessionId: string,
  name: string,
): Promise<{ related: RelatedEntity[]; envelope: CallEnvelope }> {
  const env = await callApi<{ entity_name: string; related: RelatedEntity[] }>(
    "GET",
    sessionPath(sessionId, `/knowledge/entities/${encodeURIComponent(name)}`),
  );
  return {
    related: Array.isArray(env.body?.related) ? env.body.related : [],
    envelope: env,
  };
}

export async function getPath(
  sessionId: string,
  from: string,
  to: string,
): Promise<{ path: PathEdge[] | null; envelope: CallEnvelope }> {
  const env = await callApi<{ from: string; to: string; path: PathEdge[] | null }>(
    "GET",
    sessionPath(sessionId, "/knowledge/path"),
    undefined,
    { query: qs({ from, to }) },
  );
  return { path: Array.isArray(env.body?.path) ? env.body.path : null, envelope: env };
}

export async function getGlobalGraph(): Promise<KnowledgeGraphData> {
  const env = await callApi<KnowledgeGraphData>("GET", "/knowledge/global");
  return {
    entities: Array.isArray(env.body?.entities) ? env.body.entities : [],
    edges: Array.isArray(env.body?.edges) ? env.body.edges : [],
  };
}

export async function getGlobalEntity(
  name: string,
): Promise<{ related: RelatedEntity[]; envelope: CallEnvelope }> {
  const env = await callApi<{ entity_name: string; related: RelatedEntity[] }>(
    "GET",
    `/knowledge/global/entities/${encodeURIComponent(name)}`,
  );
  return {
    related: Array.isArray(env.body?.related) ? env.body.related : [],
    envelope: env,
  };
}

export async function getGlobalSources(
  name: string,
): Promise<{ sources: string[]; envelope: CallEnvelope }> {
  const env = await callApi<{ entity_name: string; sources: string[] }>(
    "GET",
    `/knowledge/global/entities/${encodeURIComponent(name)}/sources`,
  );
  return {
    sources: Array.isArray(env.body?.sources) ? env.body.sources : [],
    envelope: env,
  };
}

export async function getGlobalPath(
  from: string,
  to: string,
): Promise<{ path: PathEdge[] | null; envelope: CallEnvelope }> {
  const env = await callApi<{ from: string; to: string; path: PathEdge[] | null }>(
    "GET",
    "/knowledge/global/path",
    undefined,
    { query: qs({ from, to }) },
  );
  return { path: Array.isArray(env.body?.path) ? env.body.path : null, envelope: env };
}

export async function getGlobalConflicts(): Promise<{
  conflicts: Conflict[];
  envelope: CallEnvelope;
}> {
  const env = await callApi<{ conflicts: Conflict[] }>(
    "GET",
    "/knowledge/global/conflicts",
  );
  return {
    conflicts: Array.isArray(env.body?.conflicts) ? env.body.conflicts : [],
    envelope: env,
  };
}

export async function getVisibility(
  sessionId: string,
): Promise<{ visibility: Visibility; envelope: CallEnvelope }> {
  const env = await callApi<{ visibility: Visibility }>(
    "GET",
    sessionPath(sessionId, "/visibility"),
  );
  return {
    visibility: env.body?.visibility === "Shared" ? "Shared" : "Private",
    envelope: env,
  };
}

export async function setVisibility(
  sessionId: string,
  visibility: Visibility,
): Promise<CallEnvelope> {
  return callApi(
    "PUT",
    sessionPath(sessionId, "/visibility"),
    { visibility },
  );
}

export async function applyFeedback(
  sessionId: string,
  input: {
    queryId: string;
    outcome: "positive" | "negative";
    memoryId: string;
    signal: "positive" | "negative";
  },
): Promise<{ applied: number; envelope: CallEnvelope }> {
  const env = await callApi<{ applied?: number }>(
    "POST",
    sessionPath(sessionId, "/feedback"),
    {
      query_id: input.queryId,
      outcome: input.outcome,
      memory_feedback: [{ memory_id: input.memoryId, signal: input.signal }],
    },
  );
  return { applied: typeof env.body?.applied === "number" ? env.body.applied : 0, envelope: env };
}

export async function getDecisions(sessionId: string): Promise<Decision[]> {
  const env = await callApi<{ decisions: Decision[] }>(
    "GET",
    sessionPath(sessionId, "/decisions"),
  );
  return Array.isArray(env.body?.decisions) ? env.body.decisions : [];
}

export async function recordDecision(
  sessionId: string,
  input: {
    choice: string;
    confidence?: number;
    queryId?: string;
    context?: string;
  },
): Promise<{ decisionId: string; envelope: CallEnvelope }> {
  const env = await callApi<{ decision_id: string }>(
    "POST",
    sessionPath(sessionId, "/decisions"),
    {
      choice: input.choice,
      confidence: input.confidence,
      query_id: input.queryId,
      context: input.context,
    },
  );
  return { decisionId: env.body?.decision_id || "", envelope: env };
}

export async function attachActionRequest(
  sessionId: string,
  decisionId: string,
  input: { kind: string; detail: string },
): Promise<CallEnvelope> {
  return callApi(
    "POST",
    sessionPath(sessionId, `/decisions/${encodeURIComponent(decisionId)}/actions`),
    input,
  );
}

export async function recordOutcomeRequest(
  sessionId: string,
  decisionId: string,
  input: { success: boolean; note?: string; profit?: number },
): Promise<{ reweighted: number; envelope: CallEnvelope }> {
  const env = await callApi<{ ok?: boolean; reweighted?: number }>(
    "POST",
    sessionPath(sessionId, `/decisions/${encodeURIComponent(decisionId)}/outcome`),
    {
      success: input.success,
      note: input.note,
      profit: input.profit,
      metrics: {},
    },
  );
  return {
    reweighted: typeof env.body?.reweighted === "number" ? env.body.reweighted : 0,
    envelope: env,
  };
}

export async function getReliability(sessionId: string): Promise<ReliabilityRow[]> {
  const env = await callApi<{ reliability: ReliabilityRow[] }>(
    "GET",
    sessionPath(sessionId, "/reliability"),
  );
  return Array.isArray(env.body?.reliability) ? env.body.reliability : [];
}

export async function getOutcomeStats(): Promise<OutcomeStats> {
  const env = await callApi<OutcomeStats>("GET", "/knowledge/outcome-stats");
  return {
    choices: Array.isArray(env.body?.choices)
      ? (env.body.choices as ChoiceStat[])
      : [],
    agents: Array.isArray(env.body?.agents) ? (env.body.agents as AgentStat[]) : [],
  };
}

export async function getSummaries(sessionId: string): Promise<Summary[]> {
  const env = await callApi<{ summaries: Summary[] }>(
    "GET",
    sessionPath(sessionId, "/summaries"),
  );
  return Array.isArray(env.body?.summaries) ? env.body.summaries : [];
}

export async function consolidateSession(sessionId: string): Promise<CallEnvelope> {
  return callApi("POST", sessionPath(sessionId, "/consolidate"), {});
}

export async function getCheckpoints(sessionId: string): Promise<Checkpoint[]> {
  const env = await callApi<{ checkpoints: Checkpoint[] }>(
    "GET",
    sessionPath(sessionId, "/checkpoints"),
  );
  return Array.isArray(env.body?.checkpoints) ? env.body.checkpoints : [];
}

export async function createCheckpointRequest(
  sessionId: string,
  input: { name: string; atIndex?: number },
): Promise<{ checkpoint: Checkpoint; envelope: CallEnvelope }> {
  const env = await callApi<Checkpoint>(
    "POST",
    sessionPath(sessionId, "/checkpoints"),
    {
      name: input.name,
      at_index: input.atIndex,
    },
  );
  const checkpoint = env.body
    ? env.body
    : { session_id: sessionId, name: input.name, at_index: input.atIndex ?? 0 };
  return { checkpoint, envelope: env };
}

export async function getStateAt(
  sessionId: string,
  query: { index?: number; checkpoint?: string },
): Promise<{ state: ReconstructedState; envelope: CallEnvelope }> {
  const env = await callApi<ReconstructedState>(
    "GET",
    sessionPath(sessionId, "/at"),
    undefined,
    { query: qs(query.index !== undefined ? { index: query.index } : { checkpoint: query.checkpoint }) },
  );
  if (!env.body) throw new ApiError("State reconstruction returned nothing", env);
  return { state: env.body, envelope: env };
}

export async function getDiff(
  sessionId: string,
  from: number,
  to: number,
): Promise<{ diff: StateDiff; envelope: CallEnvelope }> {
  const env = await callApi<StateDiff>(
    "GET",
    sessionPath(sessionId, "/diff"),
    undefined,
    { query: qs({ from, to }) },
  );
  if (!env.body) throw new ApiError("Diff returned nothing", env);
  return { diff: env.body, envelope: env };
}

export async function getHistory(
  sessionId: string,
): Promise<{ entries: HistoryEntry[]; envelope: CallEnvelope }> {
  const env = await callApi<{ history: HistoryEntry[] }>(
    "GET",
    sessionPath(sessionId, "/history"),
  );
  return {
    entries: Array.isArray(env.body?.history) ? env.body.history : [],
    envelope: env,
  };
}

export async function getMetrics(): Promise<{ text: string; envelope: CallEnvelope }> {
  const env = await callApi("GET", "/metrics");
  const text = typeof env.body === "string" ? env.body : JSON.stringify(env.body ?? "");
  return { text, envelope: env };
}
