"use client";

import {
  formatClock,
  formatMetricValue,
  formatDuration,
  headlineMetrics,
  metricDisplayName,
  metricGroups,
  parsePrometheus,
  summarizeClusterStatus,
} from "../format";
import type {
  ChatInfo,
  ClusterNodeView,
  ControlStatus,
  LogEntry,
  ProvidersInfo,
  ReplicationRow,
  Tone,
} from "../types";
import { PROMPT_GROUPS } from "../prompt-catalog";
import {
  CopyButton,
  EmptyHint,
  Pill,
  SectionTitle,
  SummaryCard,
  toneClass,
} from "./DataViews";
import { Icon, type IconName } from "./icons";

export function clusterNodeRole(node: ClusterNodeView): { label: string; tone: Tone } {
  if (node.online && node.cluster) {
    const role = node.cluster.role;
    const tone: Tone = role === "leader" ? "green" : role === "candidate" ? "amber" : "blue";
    return { label: role, tone };
  }
  if (node.running) return { label: "starting", tone: "amber" };
  return { label: "offline", tone: "red" };
}

export function NodeGrid({ nodes }: { nodes: ClusterNodeView[] }) {
  return (
    <div className="pg-node-grid">
      {nodes.map((node) => {
        const role = clusterNodeRole(node);
        return (
          <article key={node.id} className="pg-node-card">
            <div className="pg-node-head">
              <span className="pg-node-title">
                <span className={`pg-status-dot ${toneClass(role.tone)}`} aria-hidden="true" />
                <span className="pg-node-name">Node {node.id}</span>
              </span>
              <span className={`pg-pill ${toneClass(role.tone)}`}>{role.label}</span>
            </div>
            <dl className="pg-node-spec">
              <div className="pg-node-spec-row">
                <dt>HTTP</dt>
                <dd>:{node.port}</dd>
              </div>
              <div className="pg-node-spec-row">
                <dt>gRPC</dt>
                <dd>:{node.grpc_port}</dd>
              </div>
              <div className="pg-node-spec-row">
                <dt>PID</dt>
                <dd>{node.pid ?? "none"}</dd>
              </div>
            </dl>
            {node.cluster ? (
              <dl className="pg-node-stats">
                <div className="pg-node-stat">
                  <dt>Term</dt>
                  <dd>{node.cluster.term}</dd>
                </div>
                <div className="pg-node-stat">
                  <dt>Commit</dt>
                  <dd>{node.cluster.last_applied_index}</dd>
                </div>
                <div className="pg-node-stat">
                  <dt>Leader</dt>
                  <dd>{node.cluster.leader_id ?? "none"}</dd>
                </div>
              </dl>
            ) : (
              <div className="pg-node-stats pg-node-stats-pending">
                <span>{node.running ? "Waiting for cluster state" : "Process stopped"}</span>
              </div>
            )}
          </article>
        );
      })}
    </div>
  );
}

export function ClusterSummaryView({
  status,
  headline,
  waitNote,
}: {
  status: ControlStatus;
  headline: string;
  waitNote?: string;
}) {
  const summary = summarizeClusterStatus(status);
  return (
    <div className="pg-cluster-summary">
      <div className="pg-cluster-headline-row">
        <span className={`pg-status-dot ${toneClass(summary.tone)}`} />
        <span className="pg-cluster-headline">{headline}</span>
      </div>
      {waitNote && <p className="pg-muted pg-small">{waitNote}</p>}
      <NodeGrid nodes={status.nodes} />
    </div>
  );
}

export function ReplicationView({
  rows,
  hops,
  probeText,
  verified,
  leaderId,
  probeId,
}: {
  rows: ReplicationRow[];
  hops: Array<{ status: number; from_node: number; to_node: number; location?: string }>;
  probeText: string;
  verified: boolean;
  leaderId: number | null;
  probeId: string;
}) {
  return (
    <div className="pg-replication">
      <div className="pg-meta-row">
        <Pill tone={verified ? "green" : "amber"} icon={verified ? "check" : "alert"}>
          {verified ? "Present on every online node" : "Not confirmed on every node"}
        </Pill>
        {leaderId !== null && <Pill tone="green">leader node {leaderId}</Pill>}
        <span className="pg-mono-sm">probe {probeId.slice(0, 8)}</span>
        <span className="pg-muted">{probeText}</span>
      </div>
      <div className="pg-table-wrap">
        <table className="pg-table">
          <thead>
            <tr>
              <th>Node</th>
              <th>Role</th>
              <th>Online</th>
              <th>Message present</th>
              <th>Applied index</th>
              <th>Note</th>
            </tr>
          </thead>
          <tbody>
            {rows.map((row) => (
              <tr key={row.nodeId}>
                <td className="pg-table-main">Node {row.nodeId}</td>
                <td>
                  <Pill tone={row.role === "leader" ? "green" : row.online ? "blue" : "red"}>
                    {row.role}
                  </Pill>
                </td>
                <td>{row.online ? "yes" : "no"}</td>
                <td>
                  {row.hasMessage ? (
                    <span className="pg-ok-inline">
                      <Icon name="check" size={13} /> yes
                    </span>
                  ) : (
                    <span className="pg-miss-inline">
                      <Icon name="close" size={13} /> {row.online ? "no" : "n/a"}
                    </span>
                  )}
                </td>
                <td>{row.appliedIndex ?? "n/a"}</td>
                <td className="pg-muted">{row.note || ""}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      {hops.length > 0 && (
        <div className="pg-hops">
          <SectionTitle>Redirect trace</SectionTitle>
          <ul className="pg-list pg-list-tight">
            {hops.map((hop, index) => (
              <li key={`${hop.from_node}-${hop.to_node}-${index}`} className="pg-list-row">
                <Pill tone="amber">{hop.status}</Pill>
                <span>
                  node {hop.from_node} redirected the write to leader node {hop.to_node}
                </span>
                {hop.location && <span className="pg-mono-sm">{hop.location}</span>}
              </li>
            ))}
          </ul>
        </div>
      )}
    </div>
  );
}

const CONFIG_LABELS: Array<[keyof ProvidersInfo["config"], string]> = [
  ["short_term_count", "Short-term window"],
  ["consolidation_threshold", "Consolidation threshold"],
  ["consolidation_target_window", "Target window after summary"],
  ["max_tokens_default", "Default token budget"],
  ["similarity_threshold", "Similarity threshold"],
  ["top_k_default", "Top K recall"],
  ["retrieval_learning_rate", "Learning rate"],
  ["retrieval_feedback_weight", "Feedback weight"],
  ["retrieval_context_ttl_secs", "Context TTL (s)"],
  ["embedding_max_concurrency", "Embedding concurrency"],
  ["knowledge_max_workers", "Extraction workers"],
  ["consolidation_max_workers", "Consolidation workers"],
];

export function ProvidersView({ info, chat }: { info: ProvidersInfo; chat?: ChatInfo | null }) {
  const providers: Array<{ label: string; value: { provider: string; model: string }; tone: Tone }> = [
    { label: "Embeddings", value: info.embeddings, tone: "green" },
    { label: "Knowledge extractor", value: info.knowledge_extractor, tone: "violet" },
    { label: "Summarizer", value: info.summarizer, tone: "blue" },
  ];
  return (
    <div className="pg-providers">
      <div className="pg-provider-grid">
        {providers.map((item) => (
          <div key={item.label} className="pg-provider-card">
            <div className="pg-provider-label">{item.label}</div>
            <div className="pg-provider-provider">{item.value?.provider || "unknown"}</div>
            <div className="pg-provider-model">{item.value?.model || "unknown"}</div>
          </div>
        ))}
      </div>
      {chat && (
        <div className="pg-meta-row">
          <Pill tone={chat.ready ? "green" : "amber"} icon={chat.ready ? "check" : "alert"}>
            Chat model: {chat.ready ? `${chat.provider} / ${chat.model}` : "not configured"}
          </Pill>
          {chat.reason && <span className="pg-muted pg-small">{chat.reason}</span>}
        </div>
      )}
      <div className="pg-info-grid">
        <div>
          <SectionTitle>Raft membership</SectionTitle>
          {info.cluster ? (
            <ul className="pg-list pg-list-tight">
              <li className="pg-list-row">
                <Pill tone="blue">local node {info.cluster.node_id}</Pill>
              </li>
              {info.cluster.peers.map((peer) => (
                <li key={peer.id} className="pg-list-row">
                  <span className="pg-mono-sm">
                    peer {peer.id} → {peer.http_addr}
                  </span>
                </li>
              ))}
            </ul>
          ) : (
            <EmptyHint>This node is running without a Raft cluster.</EmptyHint>
          )}
        </div>
        <div>
          <SectionTitle>Runtime configuration</SectionTitle>
          <div className="pg-config-grid">
            {CONFIG_LABELS.map(([key, label]) => {
              const value = info.config ? info.config[key] : undefined;
              return (
                <div key={key} className="pg-config-row">
                  <span className="pg-config-label">{label}</span>
                  <span className="pg-config-value">{typeof value === "number" ? value : "n/a"}</span>
                </div>
              );
            })}
          </div>
        </div>
      </div>
    </div>
  );
}

export function LogsList({ entries }: { entries: LogEntry[] }) {
  if (!entries || entries.length === 0) {
    return <EmptyHint>No captured node logs yet. Node output appears here after the cluster starts producing activity.</EmptyHint>;
  }
  return (
    <div className="pg-log-list">
      {entries.map((entry, index) => (
        <div key={`${entry.at}-${entry.node}-${index}`} className="pg-log-line">
          <span className="pg-log-time">{entry.at ? formatClock(entry.at) : ""}</span>
          <span className="pg-log-node">{entry.node}</span>
          <span className="pg-log-text">{entry.line}</span>
        </div>
      ))}
    </div>
  );
}

export function MetricsExplorer({ text }: { text: string }) {
  const rows = parsePrometheus(text);
  if (rows.length === 0) {
    return <EmptyHint>No Prometheus samples were parsed from this response.</EmptyHint>;
  }
  const headlines = headlineMetrics(rows);
  const groups = metricGroups(rows);
  return (
    <div className="pg-metrics">
      <div className="pg-headline-grid">
        {headlines.map((metric) => (
          <div key={metric.label} className={`pg-headline-card ${toneClass(metric.tone)}`}>
            <div className="pg-headline-label">{metric.label}</div>
            <div className="pg-headline-value">{metric.value}</div>
            <div className="pg-headline-hint">{metric.hint}</div>
          </div>
        ))}
      </div>
      <div className="pg-metric-groups">
        {groups.map((group, index) => (
          <details key={group.title} className="pg-metric-group" open={index === 0}>
            <summary>
              <span>{group.title}</span>
              <span className="pg-muted pg-small">{group.rows.length} series</span>
            </summary>
            <div className="pg-table-wrap">
              <table className="pg-table pg-metric-table">
                <thead>
                  <tr>
                    <th>Metric</th>
                    <th>Value</th>
                  </tr>
                </thead>
                <tbody>
                  {group.rows.map((row, rowIndex) => (
                    <tr key={`${row.name}-${rowIndex}`}>
                      <td className="pg-table-main">
                        {metricDisplayName(row)}
                        <div className="pg-mono-sm pg-muted">{row.name}</div>
                      </td>
                      <td className="pg-metric-value">{formatMetricValue(row.value)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </details>
        ))}
      </div>
      <details className="pg-details">
        <summary>
          <Icon name="chevron" size={13} />
          Raw Prometheus exposition ({rows.length} samples)
        </summary>
        <div className="pg-details-body">
          <div className="pg-details-actions">
            <CopyButton text={text} label="Copy metrics" />
          </div>
          <pre className="pg-raw">{text}</pre>
        </div>
      </details>
    </div>
  );
}

const GROUP_ICONS: Record<string, IconName> = {
  basics: "sparkles",
  recall: "search",
  graph: "graph",
  learning: "brain",
  consolidation: "layers",
  history: "history",
  cluster: "server",
  runtime: "gauge",
};

export function HelpCard({ onPrompt }: { onPrompt?: (prompt: string) => void }) {
  return (
    <div className="pg-help">
      <p className="pg-help-lead">
        No shell commands or API forms. Every prompt below is routed to the real Substrate API on your local 3-node
        Raft cluster and answered with the providers configured in <code>apps/api/.env</code>.
      </p>
      <div className="pg-help-grid">
        {PROMPT_GROUPS.map((group) => (
          <div key={group.id} className="pg-help-group">
            <div className="pg-help-group-head">
              <Icon name={GROUP_ICONS[group.id] || "sparkles"} size={15} />
              <span className="pg-help-group-title">{group.title}</span>
              <span className="pg-muted pg-small">{group.prompts.length}</span>
            </div>
            <p className="pg-help-group-blurb">{group.blurb}</p>
            <div className="pg-prompt-list">
              {group.prompts.map((item) => (
                <button
                  key={item.prompt}
                  type="button"
                  className="pg-prompt-btn"
                  disabled={!onPrompt}
                  onClick={() => onPrompt?.(item.prompt)}
                  title={item.prompt}
                >
                  <span className="pg-prompt-label">{item.label}</span>
                  <span className="pg-prompt-text">{item.prompt}</span>
                </button>
              ))}
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}

export function ChatInfoPill({ chat }: { chat: ChatInfo | null }) {
  if (!chat) return <Pill tone="neutral">chat status unknown</Pill>;
  return (
    <Pill tone={chat.ready ? "green" : "amber"} icon={chat.ready ? "check" : "alert"}>
      {chat.ready ? `chat model ${chat.provider}/${chat.model}` : "chat model not configured"}
    </Pill>
  );
}

// Re-exported so Inspector can format an elapsed value consistently with chat cards.
export function durationLabel(traceMs: number): string {
  return formatDuration(traceMs);
}

export { SummaryCard };
