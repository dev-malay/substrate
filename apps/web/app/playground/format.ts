import type {
  ControlStatus,
  Memory,
  MetricRow,
  ParsedContext,
  Tone,
} from "./types";

export function shortId(id: string, length = 8): string {
  return id.length > length ? id.slice(0, length) : id;
}

export function truncate(text: string, max = 120): string {
  const clean = text.replace(/\s+/g, " ").trim();
  if (clean.length <= max) return clean;
  return clean.slice(0, Math.max(0, max - 3)).trimEnd() + "...";
}

export function stripTrailingPunctuation(text: string): string {
  return text.trim().replace(/[.!?]+$/g, "").trim();
}

export function formatDuration(ms: number): string {
  if (!Number.isFinite(ms)) return "0 ms";
  if (ms < 1000) return `${Math.round(ms)} ms`;
  return `${(ms / 1000).toFixed(ms < 10000 ? 1 : 0)} s`;
}

export function formatClock(timestamp: number | string): string {
  const date = typeof timestamp === "number" ? new Date(timestamp) : new Date(timestamp);
  if (Number.isNaN(date.getTime())) return "";
  return date.toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" });
}

export function formatScore(score: number): string {
  if (!Number.isFinite(score)) return "0.000";
  const fixed = score.toFixed(3);
  return score > 0 ? `+${fixed}` : fixed;
}

export function formatMetricValue(value: number): string {
  if (!Number.isFinite(value)) return "0";
  if (Number.isInteger(value)) return value.toLocaleString("en-US");
  if (Math.abs(value) >= 100) return value.toFixed(1);
  return value.toFixed(3).replace(/0+$/g, "").replace(/\.$/g, "");
}

export function parseContext(context: string): ParsedContext {
  const facts: string[] = [];
  const memories: string[] = [];
  const recent: Array<{ role: string; content: string }> = [];
  const lines = context.split(/\r?\n/);

  for (const line of lines) {
    if (line.startsWith("Fact: ")) {
      facts.push(line.slice("Fact: ".length));
      continue;
    }
    if (line.startsWith("Memory: ")) {
      memories.push(line.slice("Memory: ".length));
      continue;
    }
    const recentMatch = line.match(/^(user|assistant|system):\s?(.*)$/);
    if (recentMatch) {
      recent.push({ role: recentMatch[1] || "user", content: recentMatch[2] || "" });
    }
  }

  return {
    facts,
    memories,
    recent,
    raw: context,
    lineCount: lines.filter((line) => line.trim().length > 0).length,
    approxTokens: Math.ceil(context.length / 4),
  };
}

export function parsePrometheus(text: string): MetricRow[] {
  const rows: MetricRow[] = [];
  for (const rawLine of text.split(/\r?\n/)) {
    const line = rawLine.trim();
    if (!line || line.startsWith("#")) continue;
    const match = line.match(/^([a-zA-Z_:][a-zA-Z0-9_:]*)(?:\{([^}]*)\})?\s+(-?(?:\d+\.?\d*|\.\d+)(?:[eE][+-]?\d+)?|NaN|[+-]Inf)$/);
    if (!match) continue;
    const labels: Record<string, string> = {};
    const labelText = match[2] || "";
    if (labelText) {
      const labelPattern = /([a-zA-Z_][a-zA-Z0-9_]*)="((?:\\.|[^"])*)"/g;
      let labelMatch: RegExpExecArray | null;
      while ((labelMatch = labelPattern.exec(labelText))) {
        const key = labelMatch[1];
        const value = labelMatch[2];
        if (key !== undefined && value !== undefined) {
          labels[key] = value.replace(/\\"/g, '"').replace(/\\\\/g, "\\");
        }
      }
    }
    const value = Number(match[3]);
    rows.push({
      name: match[1] || "",
      labels,
      value: Number.isFinite(value) ? value : 0,
    });
  }
  return rows;
}

function labelSuffix(labels: Record<string, string>): string {
  const entries = Object.entries(labels).filter(([key]) => key !== "le");
  if (entries.length === 0) return "";
  return entries.map(([key, value]) => `${key}=${value}`).join(", ");
}

export function metricDisplayName(row: MetricRow): string {
  const base = row.name.replace(/^substrate_/, "");
  const suffix = labelSuffix(row.labels);
  return suffix ? `${base} · ${suffix}` : base;
}

export function metricCategory(name: string): string {
  if (
    name.startsWith("substrate_memory") ||
    name.startsWith("substrate_retrieval") ||
    name.startsWith("substrate_embedding_cache")
  ) {
    return "Memory and retrieval";
  }
  if (name.startsWith("substrate_raft")) return "Raft consensus";
  if (name.startsWith("substrate_knowledge") || name.startsWith("substrate_global")) {
    return "Knowledge graph";
  }
  if (
    name.startsWith("substrate_consolidation") ||
    name.startsWith("substrate_consolidations") ||
    name.startsWith("substrate_messages_consolidated") ||
    name.startsWith("substrate_summar") ||
    name.startsWith("substrate_snapshot") ||
    name.startsWith("substrate_history") ||
    name.startsWith("substrate_checkpoints") ||
    name.startsWith("substrate_reconstruction")
  ) {
    return "Consolidation and history";
  }
  if (
    name.startsWith("substrate_feedback") ||
    name.startsWith("substrate_apply_feedback") ||
    name.startsWith("substrate_rerank") ||
    name.startsWith("substrate_ovl")
  ) {
    return "Outcome learning";
  }
  return "Other";
}

export function metricGroups(rows: MetricRow[]): Array<{ title: string; rows: MetricRow[] }> {
  const order = [
    "Memory and retrieval",
    "Raft consensus",
    "Knowledge graph",
    "Consolidation and history",
    "Outcome learning",
    "Other",
  ];
  const buckets = new Map<string, MetricRow[]>();
  for (const row of rows) {
    // Raw histogram buckets add a lot of noise; keep sum/count rows.
    if (row.name.endsWith("_bucket")) continue;
    const category = metricCategory(row.name);
    const list = buckets.get(category) || [];
    list.push(row);
    buckets.set(category, list);
  }
  return order
    .map((title) => ({ title, rows: buckets.get(title) || [] }))
    .filter((group) => group.rows.length > 0);
}

function sumMetric(rows: MetricRow[], name: string): number {
  let total = 0;
  for (const row of rows) {
    if (row.name === name) total += row.value;
  }
  return total;
}

function singleMetric(rows: MetricRow[], name: string): number | null {
  const row = rows.find((item) => item.name === name);
  return row ? row.value : null;
}

export type HeadlineMetric = {
  label: string;
  value: string;
  hint: string;
  tone?: "green" | "amber" | "red";
};

export function headlineMetrics(rows: MetricRow[]): HeadlineMetric[] {
  const out: HeadlineMetric[] = [];
  const messages =
    sumMetric(rows, "substrate_memory_messages_added_total");
  const contexts = sumMetric(rows, "substrate_memory_context_requests_total");
  const feedback = sumMetric(rows, "substrate_feedback_total");
  const commit = singleMetric(rows, "substrate_raft_commit_index");
  const leader = singleMetric(rows, "substrate_raft_is_leader");
  const term = singleMetric(rows, "substrate_raft_term");
  const predictions = sumMetric(rows, "substrate_ovl_decisions_total");
  const outcomes = sumMetric(rows, "substrate_ovl_outcomes_total");
  const reweights = sumMetric(rows, "substrate_ovl_reweights_total");
  const summaries = singleMetric(rows, "substrate_summaries");
  const consolidations = sumMetric(rows, "substrate_consolidations_total");
  const globalEntities = singleMetric(rows, "substrate_global_entities");
  const conflicts = singleMetric(rows, "substrate_global_conflicts");

  out.push({
    label: "Messages",
    value: formatMetricValue(messages),
    hint: "written to working memory",
    tone: "green",
  });
  out.push({
    label: "Context assemblies",
    value: formatMetricValue(contexts),
    hint: "token-budgeted prompts built",
  });
  out.push({
    label: "Feedback updates",
    value: formatMetricValue(feedback),
    hint: "explicit or outcome-derived",
  });
  out.push({
    label: "Raft commit index",
    value: commit === null ? "off" : formatMetricValue(commit),
    hint:
      leader === null
        ? "cluster not active on this node"
        : leader >= 0.5
          ? `this node is leader · term ${formatMetricValue(term ?? 0)}`
          : `follower · term ${formatMetricValue(term ?? 0)}`,
    tone: leader === null ? "amber" : leader >= 0.5 ? "green" : undefined,
  });
  out.push({
    label: "Decisions and outcomes",
    value: `${formatMetricValue(predictions)} / ${formatMetricValue(outcomes)}`,
    hint: `${formatMetricValue(reweights)} memories reweighted`,
  });
  out.push({
    label: "Summaries",
    value: formatMetricValue(summaries ?? 0),
    hint: `${formatMetricValue(consolidations)} consolidation runs`,
  });
  if (globalEntities !== null || conflicts !== null) {
    out.push({
      label: "Global graph",
      value: `${formatMetricValue(globalEntities ?? 0)} entities`,
      hint: `${formatMetricValue(conflicts ?? 0)} relationship conflicts`,
      tone: (conflicts ?? 0) > 0 ? "amber" : undefined,
    });
  }
  return out;
}

export function classNames(...values: Array<string | false | null | undefined>): string {
  return values.filter(Boolean).join(" ");
}

const STOP_WORDS = new Set([
  "the",
  "a",
  "an",
  "this",
  "that",
  "these",
  "those",
  "memory",
  "memories",
  "fact",
  "facts",
  "about",
  "for",
  "on",
  "of",
  "in",
  "to",
  "from",
  "with",
  "and",
  "or",
  "it",
  "my",
  "our",
  "please",
]);

export function matchMemory(
  target: string,
  memories: Memory[],
): { memory: Memory | null; matchedTokens: number; tokenCount: number } {
  const lowerTarget = target.toLowerCase().trim();
  const tokens = lowerTarget
    .split(/[^a-z0-9_-]+/)
    .map((token) => token.trim())
    .filter((token) => token.length > 1 && !STOP_WORDS.has(token));
  if (memories.length === 0) return { memory: null, matchedTokens: 0, tokenCount: tokens.length };

  const scored = memories.map((memory) => {
    const text = memory.text.toLowerCase();
    let matches = 0;
    for (const token of tokens) {
      if (text.includes(token)) matches += 1;
    }
    let score = matches * 10;
    if (tokens.length > 0 && lowerTarget.includes(text.slice(0, Math.min(12, text.length)))) {
      score += 4;
    }
    if (lowerTarget.includes(memory.memory_id.toLowerCase())) score += 20;
    if (lowerTarget.includes(memory.memory_id.slice(0, 8).toLowerCase())) score += 15;
    return { memory, matches, score: score + memory.score };
  });

  scored.sort((a, b) => b.score - a.score || b.memory.score - a.memory.score);
  const best = scored[0];
  if (!best) return { memory: null, matchedTokens: 0, tokenCount: tokens.length };

  const matchedTokens = best.matches;
  const acceptable =
    tokens.length === 0 ||
    matchedTokens > 0 ||
    lowerTarget.includes(best.memory.memory_id.toLowerCase()) ||
    lowerTarget.includes(best.memory.memory_id.slice(0, 8).toLowerCase());
  return {
    memory: acceptable ? best.memory : null,
    matchedTokens,
    tokenCount: tokens.length,
  };
}

export function wait(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

export function clusterMajority(status: ControlStatus): number {
  return Math.floor(status.nodes.length / 2) + 1;
}

export function settledClusterLeader(
  status: ControlStatus,
): ControlStatus["nodes"][number] | null {
  const active = status.nodes.filter((node) => node.online || node.running);
  if (active.length < clusterMajority(status)) return null;
  if (active.some((node) => !node.online || !node.cluster)) return null;
  const leaders = active.filter((node) => node.cluster?.role === "leader");
  if (leaders.length !== 1) return null;
  const leader = leaders[0];
  if (!leader?.cluster) return null;
  const term = leader.cluster.term;
  const applied = leader.cluster.last_applied_index;
  const agreed = active.every((node) => {
    const cluster = node.cluster;
    if (!cluster) return false;
    return (
      cluster.leader_id === leader.id &&
      cluster.term === term &&
      cluster.last_applied_index >= applied
    );
  });
  return agreed ? leader : null;
}

export function summarizeClusterStatus(status: ControlStatus): {
  headline: string;
  note?: string;
  tone: Tone;
  leader: ControlStatus["nodes"][number] | null;
} {
  const total = status.nodes.length;
  const majority = clusterMajority(status);
  const online = status.nodes.filter((node) => node.online);
  const onlineCount = online.length;
  const rawLeader = online.find((node) => node.cluster?.role === "leader") || null;
  if (onlineCount === 0) {
    return {
      headline: "All cluster nodes are offline.",
      note: "Start a node from the Cluster tab or reset the cluster to bring the 3-node Raft group back.",
      tone: "red",
      leader: null,
    };
  }
  if (onlineCount < majority) {
    const needed = majority - onlineCount;
    return {
      headline: `${onlineCount} of ${total} nodes online. Raft has no majority, so writes cannot commit.`,
      note: `Start ${needed === 1 ? "one more node" : `${needed} more nodes`} to restore quorum.`,
      tone: "red",
      leader: null,
    };
  }
  if (!rawLeader || !rawLeader.cluster) {
    return {
      headline: `${onlineCount} of ${total} nodes online, waiting for a leader.`,
      note: "A majority is online, so an election should finish in a moment.",
      tone: "amber",
      leader: null,
    };
  }
  const settledLeader = settledClusterLeader(status);
  if (!settledLeader) {
    const starting = status.nodes.filter(
      (node) => (node.running || node.online) && (!node.online || !node.cluster),
    );
    const reason =
      starting.length > 0
        ? `Node ${starting.map((node) => node.id).join(", ")} ${starting.length === 1 ? "is" : "are"} still joining the cluster.`
        : "The nodes have not agreed on the same leader, term, and log position yet.";
    return {
      headline: `Node ${rawLeader.id} leads at term ${rawLeader.cluster.term}, but the cluster is still converging.`,
      note: `${reason} Refresh cluster status in a moment.`,
      tone: "amber",
      leader: rawLeader,
    };
  }
  const term = rawLeader.cluster.term;
  const commit = rawLeader.cluster.last_applied_index;
  if (onlineCount === total) {
    return {
      headline: `Node ${rawLeader.id} leads at term ${term}, commit index ${commit}. All ${total} nodes online.`,
      tone: "green",
      leader: rawLeader,
    };
  }
  return {
    headline: `Node ${rawLeader.id} leads at term ${term}, commit index ${commit}.`,
    note: `${onlineCount} of ${total} nodes online. A majority is still available.`,
    tone: "amber",
    leader: rawLeader,
  };
}
