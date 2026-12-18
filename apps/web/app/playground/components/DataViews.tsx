"use client";

import { useState, type ReactNode } from "react";
import {
  formatClock,
  formatScore,
  formatDuration,
  shortId,
  truncate,
} from "../format";
import type {
  Checkpoint,
  Conflict,
  ContextSnapshot,
  Decision,
  HistoryEntry,
  OutcomeStats,
  ParsedContext,
  RelatedEntity,
  ReliabilityRow,
  ReconstructedState,
  SearchResult,
  StateDiff,
  Summary,
  Tone,
  Visibility,
} from "../types";
import { Icon, type IconName } from "./icons";

export function toneClass(tone?: Tone): string {
  return tone ? `pg-tone-${tone}` : "pg-tone-neutral";
}

export function Pill({
  children,
  tone = "neutral",
  icon,
}: {
  children: ReactNode;
  tone?: Tone;
  icon?: IconName;
}) {
  return (
    <span className={`pg-pill ${toneClass(tone)}`}>
      {icon && <Icon name={icon} size={12} />}
      {children}
    </span>
  );
}

export function ScorePill({ score }: { score: number }) {
  const tone: Tone = score > 0 ? "green" : score < 0 ? "red" : "neutral";
  return <span className={`pg-score ${toneClass(tone)}`}>{formatScore(score)}</span>;
}

export function SectionTitle({
  children,
  right,
}: {
  children: ReactNode;
  right?: ReactNode;
}) {
  return (
    <div className="pg-section-title">
      <span>{children}</span>
      {right && <span className="pg-section-right">{right}</span>}
    </div>
  );
}

export function EmptyHint({ children }: { children: ReactNode }) {
  return <p className="pg-empty-hint">{children}</p>;
}

export function CopyButton({ text, label = "Copy" }: { text: string; label?: string }) {
  const [copied, setCopied] = useState(false);
  return (
    <button
      type="button"
      className="pg-copy"
      onClick={() => {
        const clipboard = typeof navigator !== "undefined" ? navigator.clipboard : undefined;
        if (!clipboard) return;
        void clipboard
          .writeText(text)
          .then(() => {
            setCopied(true);
            window.setTimeout(() => setCopied(false), 1500);
          })
          .catch(() => undefined);
      }}
    >
      <Icon name={copied ? "check" : "copy"} size={12} />
      {copied ? "Copied" : label}
    </button>
  );
}

export function TraceLine({
  trace,
  note,
}: {
  trace: {
    nodeId: number;
    port: number;
    redirects: Array<{ status: number; from_node: number; to_node: number }>;
    durationMs: number;
    status: number;
  };
  note?: string;
}) {
  const hops = trace.redirects || [];
  return (
    <div className="pg-trace">
      <span className="pg-trace-chip">
        <Icon name="server" size={12} />
        {hops.length > 0
          ? `node ${trace.nodeId}:${trace.port}`
          : `node ${trace.nodeId}:${trace.port}`}
      </span>
      {hops.map((hop, index) => (
        <span className="pg-trace-hop" key={`${hop.from_node}-${hop.to_node}-${index}`}>
          <Icon name="arrow-right" size={11} />
          {hop.status} node {hop.to_node}
        </span>
      ))}
      <span className="pg-trace-chip">{trace.status || "ERR"}</span>
      <span className="pg-trace-chip">{formatDuration(trace.durationMs)}</span>
      {note && <span className="pg-trace-note">{note}</span>}
    </div>
  );
}

export function ContextBreakdown({
  parsed,
  compact = false,
}: {
  parsed: ParsedContext;
  compact?: boolean;
}) {
  const total = parsed.facts.length + parsed.memories.length + parsed.recent.length;
  if (total === 0) {
    return <EmptyHint>This context was assembled empty. Pin a fact or chat a few turns first.</EmptyHint>;
  }
  return (
    <div className={`pg-context-grid ${compact ? "is-compact" : ""}`}>
      <div className="pg-context-col">
        <SectionTitle right={parsed.facts.length}>Core facts</SectionTitle>
        {parsed.facts.length === 0 ? (
          <EmptyHint>No pinned facts.</EmptyHint>
        ) : (
          <ul className="pg-list">
            {parsed.facts.map((fact, index) => (
              <li key={`${index}-${fact}`} className="pg-list-row">
                <span className="pg-dot pg-dot-green" />
                <span>{fact}</span>
              </li>
            ))}
          </ul>
        )}
      </div>
      <div className="pg-context-col">
        <SectionTitle right={parsed.memories.length}>Recalled memories</SectionTitle>
        {parsed.memories.length === 0 ? (
          <EmptyHint>No vectors crossed the similarity threshold.</EmptyHint>
        ) : (
          <ul className="pg-list">
            {parsed.memories.map((memory, index) => (
              <li key={`${index}-${memory}`} className="pg-list-row">
                <span className="pg-dot pg-dot-violet" />
                <span>{memory}</span>
              </li>
            ))}
          </ul>
        )}
      </div>
      <div className="pg-context-col">
        <SectionTitle right={parsed.recent.length}>Recent turns</SectionTitle>
        {parsed.recent.length === 0 ? (
          <EmptyHint>No recent messages in the working window.</EmptyHint>
        ) : (
          <ul className="pg-list">
            {parsed.recent.map((entry, index) => (
              <li key={`${index}-${entry.content}`} className="pg-list-row">
                <span className={`pg-role pg-role-${entry.role}`}>{entry.role}</span>
                <span>{entry.content}</span>
              </li>
            ))}
          </ul>
        )}
      </div>
    </div>
  );
}

export function ContextMeta({ snapshot, parsed }: { snapshot: ContextSnapshot; parsed: ParsedContext }) {
  return (
    <div className="pg-meta-row">
      <Pill tone="green" icon="layers">
        {parsed.approxTokens} approx tokens
      </Pill>
      <Pill>{parsed.lineCount} lines</Pill>
      <Pill>{parsed.facts.length} facts</Pill>
      <Pill tone="violet">{parsed.memories.length} memories</Pill>
      <Pill>{parsed.recent.length} recent</Pill>
      <span className="pg-muted">{snapshot.source}</span>
      <span className="pg-muted">{formatClock(snapshot.at)}</span>
      {snapshot.queryId && <span className="pg-mono-sm">query {shortId(snapshot.queryId, 10)}</span>}
    </div>
  );
}

export function ContextRaw({ raw, label = "Raw assembled context" }: { raw: string; label?: string }) {
  if (!raw.trim()) return null;
  return (
    <details className="pg-details">
      <summary>
        <Icon name="chevron" size={13} />
        {label}
      </summary>
      <div className="pg-details-body">
        <div className="pg-details-actions">
          <CopyButton text={raw} label="Copy context" />
        </div>
        <pre className="pg-raw">{raw}</pre>
      </div>
    </details>
  );
}

export function SearchResultsView({ results }: { results: SearchResult[] }) {
  if (results.length === 0) {
    return <EmptyHint>No vectors matched that query. Teach a fact first, then search again.</EmptyHint>;
  }
  return (
    <ol className="pg-rank-list">
      {results.map((result, index) => (
        <li key={result.memory_id || index} className="pg-rank-row">
          <span className="pg-rank-index">{index + 1}</span>
          <div className="pg-rank-body">
            <div className="pg-rank-text">{result.text}</div>
            <div className="pg-rank-meta">
              <span className="pg-mono-sm">{shortId(result.memory_id, 10)}</span>
            </div>
          </div>
          <ScorePill score={result.score} />
        </li>
      ))}
    </ol>
  );
}

export function RelatedListView({
  related,
  onSelectEntity,
}: {
  related: RelatedEntity[];
  onSelectEntity?: (name: string) => void;
}) {
  if (related.length === 0) {
    return <EmptyHint>No relationships are recorded for this entity yet.</EmptyHint>;
  }
  return (
    <ul className="pg-list">
      {related.map((item, index) => (
        <li key={`${item.name}-${item.relationship_type}-${item.direction}-${index}`} className="pg-list-row pg-related-row">
          <span className={`pg-rel-dir pg-rel-${item.direction}`}>
            {item.direction === "outgoing" ? "to" : "from"}
          </span>
          <span className="pg-rel-type">{item.relationship_type}</span>
          {onSelectEntity ? (
            <button
              type="button"
              className="pg-inline-link"
              onClick={() => onSelectEntity(item.name)}
            >
              {item.name}
            </button>
          ) : (
            <span className="pg-related-name">{item.name}</span>
          )}
          <span className="pg-entity-type">{item.entity_type}</span>
        </li>
      ))}
    </ul>
  );
}

export function SourcesView({ sources }: { sources: string[] }) {
  if (sources.length === 0) {
    return <EmptyHint>No sources are recorded. A session contributes sources after it is shared and its graph merges into global memory.</EmptyHint>;
  }
  return (
    <ul className="pg-list">
      {sources.map((source, index) => (
        <li key={`${source}-${index}`} className="pg-list-row">
          <Icon name="file" size={13} />
          <span className="pg-mono-sm">{source}</span>
        </li>
      ))}
    </ul>
  );
}

export function ConflictsView({ conflicts }: { conflicts: Conflict[] }) {
  if (conflicts.length === 0) {
    return (
      <div className="pg-ok-row">
        <Icon name="check" size={14} />
        No conflicting relationships in global memory.
      </div>
    );
  }
  return (
    <ul className="pg-list">
      {conflicts.map((conflict, index) => (
        <li key={`${conflict.from}-${conflict.relationship_type}-${index}`} className="pg-list-row pg-conflict-row">
          <span className="pg-conflict-from">{conflict.from}</span>
          <span className="pg-rel-type">{conflict.relationship_type}</span>
          <span className="pg-conflict-targets">
            {conflict.targets.map((target) => (
              <span className="pg-tag" key={target}>
                {target}
              </span>
            ))}
          </span>
        </li>
      ))}
    </ul>
  );
}

export function VisibilityView({ visibility }: { visibility: Visibility }) {
  return (
    <div className="pg-inline-row">
      <Pill tone={visibility === "Shared" ? "green" : "neutral"} icon={visibility === "Shared" ? "globe" : "lock"}>
        {visibility}
      </Pill>
      <span className="pg-muted">
        {visibility === "Shared"
          ? "This session's extracted graph is merged into global memory."
          : "This session's graph stays isolated from global memory."}
      </span>
    </div>
  );
}

export function FeedbackView({
  memory,
  signal,
  count,
  before,
  after,
  applied,
}: {
  memory: { memory_id: string; text: string };
  signal: "positive" | "negative";
  count: number;
  before: number;
  after: number;
  applied: number;
}) {
  const delta = after - before;
  return (
    <div className="pg-feedback">
      <div className="pg-feedback-memory">
        <span className="pg-mono-sm">{shortId(memory.memory_id, 10)}</span>
        <span>{memory.text}</span>
      </div>
      <div className="pg-meta-row">
        <Pill tone={signal === "positive" ? "green" : "amber"} icon={signal === "positive" ? "check" : "alert"}>
          {signal} x{count}
        </Pill>
        <span className="pg-score-shift">
          <ScorePill score={before} />
          <Icon name="arrow-right" size={13} />
          <ScorePill score={after} />
        </span>
        <Pill tone={delta > 0 ? "green" : delta < 0 ? "red" : "neutral"}>
          {delta > 0 ? "+" : ""}
          {delta.toFixed(3)} net
        </Pill>
        <span className="pg-muted">{applied} updates applied</span>
      </div>
      <p className="pg-muted pg-small">
        Explicit feedback applies an EMA learning step to this memory's retrieval score, so future context assembly ranks it higher or lower.
      </p>
    </div>
  );
}

export function ReliabilityTable({
  reliability,
  memoryTexts,
}: {
  reliability: ReliabilityRow[];
  memoryTexts: Record<string, string>;
}) {
  if (reliability.length === 0) {
    return <EmptyHint>No outcome-linked decisions have been recorded yet. Record a decision, then record its outcome.</EmptyHint>;
  }
  return (
    <div className="pg-table-wrap">
      <table className="pg-table">
        <thead>
          <tr>
            <th>Memory</th>
            <th>Wins</th>
            <th>Decisions</th>
            <th>Rate</th>
          </tr>
        </thead>
        <tbody>
          {reliability.map((row) => (
            <tr key={row.memory_id}>
              <td>
                <div className="pg-table-main">{memoryTexts[row.memory_id] || "(memory no longer in working set)"}</div>
                <div className="pg-mono-sm">{shortId(row.memory_id, 10)}</div>
              </td>
              <td>{row.wins}</td>
              <td>{row.total}</td>
              <td>
                <div className="pg-bar-cell">
                  <span className="pg-bar">
                    <span
                      className="pg-bar-fill"
                      style={{ width: `${Math.round(Math.max(0, Math.min(1, row.rate)) * 100)}%` }}
                    />
                  </span>
                  <span>{Math.round(row.rate * 100)}%</span>
                </div>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

export function OutcomeStatsView({ stats }: { stats: OutcomeStats }) {
  const hasChoices = stats.choices.length > 0;
  const hasAgents = stats.agents.length > 0;
  if (!hasChoices && !hasAgents) {
    return <EmptyHint>No outcomes recorded yet. Outcomes update choice win rates and reweight the memories behind each decision.</EmptyHint>;
  }
  return (
    <div className="pg-two-col">
      <div>
        <SectionTitle>Choices</SectionTitle>
        {hasChoices ? (
          <ul className="pg-mini-list">
            {stats.choices.map((item) => (
              <li key={item.choice}>
                <span className="pg-mini-main">{item.choice}</span>
                <span className="pg-mini-meta">
                  {item.wins}/{item.total} · {Math.round(item.rate * 100)}%
                </span>
              </li>
            ))}
          </ul>
        ) : (
          <EmptyHint>No choice outcomes yet.</EmptyHint>
        )}
      </div>
      <div>
        <SectionTitle>Agents</SectionTitle>
        {hasAgents ? (
          <ul className="pg-mini-list">
            {stats.agents.map((agent) => (
              <li key={agent.agent_id}>
                <span className="pg-mini-main">{agent.agent_id}</span>
                <span className="pg-mini-meta">
                  {agent.wins}/{agent.decisions} · {Math.round(agent.rate * 100)}%
                </span>
              </li>
            ))}
          </ul>
        ) : (
          <EmptyHint>No agent stats yet.</EmptyHint>
        )}
      </div>
    </div>
  );
}

export function DecisionList({
  decisions,
  memoryTexts,
  limit,
}: {
  decisions: Decision[];
  memoryTexts?: Record<string, string>;
  limit?: number;
}) {
  if (decisions.length === 0) {
    return <EmptyHint>No decisions recorded in this session yet. Try "Record decision: Send the renewal reminder to Quillon Labs".</EmptyHint>;
  }
  const ordered = [...decisions].slice().reverse();
  const shown = limit ? ordered.slice(0, limit) : ordered;
  return (
    <ul className="pg-decision-list">
      {shown.map((decision) => {
        const statusTone: Tone =
          decision.status === "closed" ? "neutral" : decision.status === "acted" ? "blue" : "amber";
        const linked = decision.memory_ids || [];
        return (
          <li key={decision.id} className="pg-decision-card">
            <div className="pg-decision-head">
              <span className="pg-decision-choice">{decision.choice}</span>
              <Pill tone={statusTone}>{decision.status}</Pill>
            </div>
            <div className="pg-meta-row">
              <span className="pg-mono-sm">{shortId(decision.id, 12)}</span>
              <Pill>confidence {Math.round(decision.confidence * 100)}%</Pill>
              <Pill tone="violet">{linked.length} linked memories</Pill>
              {decision.agent_id && <Pill>{decision.agent_id}</Pill>}
              <span className="pg-muted">{formatClock(decision.created_at)}</span>
            </div>
            {linked.length > 0 && memoryTexts && (
              <ul className="pg-linked-list">
                {linked.map((memoryId) => (
                  <li key={memoryId}>
                    <span className="pg-dot pg-dot-violet" />
                    <span>{memoryTexts[memoryId] || shortId(memoryId, 10)}</span>
                  </li>
                ))}
              </ul>
            )}
          </li>
        );
      })}
      {limit && ordered.length > limit && (
        <li className="pg-muted pg-small">And {ordered.length - limit} older decisions.</li>
      )}
    </ul>
  );
}

export function DecisionDetail({ decision }: { decision: Decision }) {
  return (
    <div className="pg-decision-card">
      <div className="pg-decision-head">
        <span className="pg-decision-choice">{decision.choice}</span>
        <Pill tone={decision.status === "closed" ? "neutral" : "blue"}>{decision.status}</Pill>
      </div>
      <div className="pg-meta-row">
        <span className="pg-mono-sm">{decision.id}</span>
        <Pill>confidence {Math.round(decision.confidence * 100)}%</Pill>
        <Pill tone="violet">{decision.memory_ids.length} linked memories</Pill>
        <span className="pg-muted">{formatClock(decision.created_at)}</span>
      </div>
    </div>
  );
}

export function SummaryCard({ summary }: { summary: Summary }) {
  return (
    <div className="pg-summary-card">
      <div className="pg-summary-text">{summary.text}</div>
      <div className="pg-meta-row">
        <span className="pg-mono-sm">{shortId(summary.id, 12)}</span>
        <Pill tone="blue">{summary.model}</Pill>
        <Pill>{summary.prompt_version}</Pill>
        <Pill>{summary.consumed_count} messages compacted</Pill>
        <Pill>at index {summary.created_at_index}</Pill>
      </div>
    </div>
  );
}

const SUMMARY_STATUS_COPY: Record<
  "created" | "existing" | "not_enough" | "timeout",
  { label: string; tone: Tone; hint: string }
> = {
  created: {
    label: "New summary created",
    tone: "green",
    hint: "Older turns were compacted by the real summarizer provider and stay available in summaries and history.",
  },
  existing: {
    label: "Summary already exists",
    tone: "blue",
    hint: "Working memory is still below the consolidation threshold. This is the latest summary.",
  },
  not_enough: {
    label: "Below threshold",
    tone: "amber",
    hint: "Consolidation only runs when working memory holds more messages than the threshold.",
  },
  timeout: {
    label: "Summarizer still working",
    tone: "amber",
    hint: "The consolidation job was accepted but the real summarizer did not finish within 25 seconds. Check summaries again in a moment.",
  },
};

export function SummaryStatusView({
  summary,
  status,
  messageCount,
  threshold,
  window: targetWindow,
}: {
  summary: Summary | null;
  status: "created" | "existing" | "not_enough" | "timeout";
  messageCount: number;
  threshold: number;
  window: number;
}) {
  const copy = SUMMARY_STATUS_COPY[status];
  return (
    <div className="pg-summary-view">
      <div className="pg-meta-row">
        <Pill tone={copy.tone} icon={status === "created" ? "check" : status === "existing" ? "layers" : "alert"}>
          {copy.label}
        </Pill>
        <Pill>
          {messageCount} messages / threshold {threshold} / window {targetWindow}
        </Pill>
      </div>
      <p className="pg-muted pg-small">{copy.hint}</p>
      {summary ? <SummaryCard summary={summary} /> : null}
    </div>
  );
}

export function SummariesView({
  summaries,
  messageCount,
  threshold,
  window: targetWindow,
}: {
  summaries: Summary[];
  messageCount: number;
  threshold: number;
  window: number;
}) {
  return (
    <div className="pg-summaries">
      <div className="pg-meta-row">
        <Pill tone="blue">{summaries.length} summaries</Pill>
        <Pill>{messageCount} working messages</Pill>
        <Pill>threshold {threshold}</Pill>
        <Pill>target window {targetWindow}</Pill>
      </div>
      {summaries.length === 0 ? (
        <EmptyHint>
          No summaries yet. Chat enough turns to cross {threshold} working messages, then ask "Summarize the conversation".
        </EmptyHint>
      ) : (
        <ul className="pg-summary-list">
          {[...summaries]
            .slice()
            .reverse()
            .map((summary) => (
              <li key={summary.id}>
                <SummaryCard summary={summary} />
              </li>
            ))}
        </ul>
      )}
    </div>
  );
}

export function CheckpointTable({
  checkpoints,
  onPrompt,
}: {
  checkpoints: Checkpoint[];
  onPrompt?: (prompt: string) => void;
}) {
  if (checkpoints.length === 0) {
    return <EmptyHint>No checkpoints yet. Try "Create a checkpoint called after-facts".</EmptyHint>;
  }
  return (
    <div className="pg-table-wrap">
      <table className="pg-table">
        <thead>
          <tr>
            <th>Name</th>
            <th>Index</th>
            <th>Session</th>
            {onPrompt && <th />}
          </tr>
        </thead>
        <tbody>
          {checkpoints.map((checkpoint) => (
            <tr key={checkpoint.name}>
              <td className="pg-table-main">{checkpoint.name}</td>
              <td>{checkpoint.at_index}</td>
              <td className="pg-mono-sm">{shortId(checkpoint.session_id, 10)}</td>
              {onPrompt && (
                <td className="pg-table-action">
                  <button
                    type="button"
                    className="pg-inline-link"
                    onClick={() => onPrompt(`Show checkpoint ${checkpoint.name}`)}
                  >
                    View state
                  </button>
                </td>
              )}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

export function StateView({ state, label }: { state: ReconstructedState; label?: string }) {
  const entityList = Array.isArray(state.entities) ? state.entities : [];
  const relationshipList = Array.isArray(state.relationships) ? state.relationships : [];
  const summaryList = Array.isArray(state.summaries) ? state.summaries : [];
  const messageList = Array.isArray(state.messages) ? state.messages : [];
  const facts = Array.isArray(state.facts) ? state.facts : [];
  return (
    <div className="pg-state">
      <div className="pg-meta-row">
        {label && <Pill tone="blue">{label}</Pill>}
        <Pill>Raft index {state.at_index}</Pill>
        <Pill>{messageList.length} messages</Pill>
        <Pill tone="green">{facts.length} facts</Pill>
        <Pill tone="violet">{entityList.length} entities</Pill>
        <Pill>{relationshipList.length} relationships</Pill>
        <Pill tone="blue">{summaryList.length} summaries</Pill>
      </div>
      <details className="pg-details">
        <summary>
          <Icon name="chevron" size={13} />
          Inspect reconstructed state
        </summary>
        <div className="pg-details-body pg-state-details">
          <div>
            <SectionTitle right={facts.length}>Core facts</SectionTitle>
            {facts.length === 0 ? (
              <EmptyHint>No core facts at this index.</EmptyHint>
            ) : (
              <ul className="pg-list">
                {facts.map((fact, index) => (
                  <li key={`${index}-${fact}`} className="pg-list-row">
                    <span className="pg-dot pg-dot-green" />
                    <span>{fact}</span>
                  </li>
                ))}
              </ul>
            )}
          </div>
          <div>
            <SectionTitle right={entityList.length}>Entities and relationships</SectionTitle>
            {entityList.length === 0 ? (
              <EmptyHint>No entities extracted by this index.</EmptyHint>
            ) : (
              <div className="pg-chip-wrap">
                {entityList.map((entity) => (
                  <span className="pg-tag" key={`${entity.name}-${entity.entity_type}`}>
                    {entity.name} <em>{entity.entity_type}</em>
                  </span>
                ))}
              </div>
            )}
            {relationshipList.length > 0 && (
              <ul className="pg-list pg-list-tight">
                {relationshipList.map((rel, index) => (
                  <li key={`${rel.from}-${rel.to}-${index}`} className="pg-list-row pg-related-row">
                    <span className="pg-related-name">{rel.from}</span>
                    <span className="pg-rel-type">{rel.relationship_type}</span>
                    <span className="pg-related-name">{rel.to}</span>
                  </li>
                ))}
              </ul>
            )}
          </div>
          <div>
            <SectionTitle right={summaryList.length}>Summaries</SectionTitle>
            {summaryList.length === 0 ? (
              <EmptyHint>No summaries at this index.</EmptyHint>
            ) : (
              <ul className="pg-list">
                {summaryList.map((summary) => (
                  <li key={summary.id} className="pg-list-row">
                    <span>{truncate(summary.text, 220)}</span>
                  </li>
                ))}
              </ul>
            )}
          </div>
          <div>
            <SectionTitle right={messageList.length}>Working messages</SectionTitle>
            {messageList.length === 0 ? (
              <EmptyHint>No working messages at this index.</EmptyHint>
            ) : (
              <ul className="pg-list">
                {messageList.map((message) => (
                  <li key={message.id} className="pg-list-row">
                    <span className={`pg-role pg-role-${message.role}`}>{message.role}</span>
                    <span>{message.content}</span>
                  </li>
                ))}
              </ul>
            )}
          </div>
        </div>
      </details>
    </div>
  );
}

function DiffBucket({
  title,
  added,
  removed,
}: {
  title: string;
  added: string[];
  removed: string[];
}) {
  if (added.length === 0 && removed.length === 0) return null;
  return (
    <div className="pg-diff-bucket">
      <SectionTitle right={`+${added.length} / -${removed.length}`}>{title}</SectionTitle>
      <ul className="pg-list pg-list-tight">
        {added.map((item, index) => (
          <li key={`add-${index}-${item}`} className="pg-list-row pg-diff-add">
            <span className="pg-diff-sign">+</span>
            <span>{item}</span>
          </li>
        ))}
        {removed.map((item, index) => (
          <li key={`rem-${index}-${item}`} className="pg-list-row pg-diff-remove">
            <span className="pg-diff-sign">-</span>
            <span>{item}</span>
          </li>
        ))}
      </ul>
    </div>
  );
}

export function DiffView({ diff, from, to }: { diff: StateDiff; from: number; to: number }) {
  const entityAdded = (diff.entities_added || []).map((e) => `${e.name} (${e.entity_type})`);
  const entityRemoved = (diff.entities_removed || []).map((e) => `${e.name} (${e.entity_type})`);
  const relAdded = (diff.relationships_added || []).map(
    (r) => `${r.from} ${r.relationship_type} ${r.to}`,
  );
  const relRemoved = (diff.relationships_removed || []).map(
    (r) => `${r.from} ${r.relationship_type} ${r.to}`,
  );
  const factsAdded = diff.facts_added || [];
  const factsRemoved = diff.facts_removed || [];
  const summariesAdded = (diff.summaries_added || []).map((s) => truncate(s.text, 160));
  const summariesRemoved = (diff.summaries_removed || []).map((s) => truncate(s.text, 160));
  const empty =
    entityAdded.length +
      entityRemoved.length +
      relAdded.length +
      relRemoved.length +
      factsAdded.length +
      factsRemoved.length +
      summariesAdded.length +
      summariesRemoved.length ===
      0 &&
    diff.message_count_delta === 0;
  return (
    <div className="pg-diff">
      <div className="pg-meta-row">
        <Pill tone="blue">
          index {from} to {to}
        </Pill>
        <Pill tone={diff.message_count_delta === 0 ? "neutral" : diff.message_count_delta > 0 ? "green" : "amber"}>
          working messages {diff.message_count_delta >= 0 ? "+" : ""}
          {diff.message_count_delta}
        </Pill>
      </div>
      {empty ? (
        <EmptyHint>No reconstructed state differences between these indices.</EmptyHint>
      ) : (
        <div className="pg-diff-grid">
          <DiffBucket title="Core facts" added={factsAdded} removed={factsRemoved} />
          <DiffBucket title="Entities" added={entityAdded} removed={entityRemoved} />
          <DiffBucket title="Relationships" added={relAdded} removed={relRemoved} />
          <DiffBucket title="Summaries" added={summariesAdded} removed={summariesRemoved} />
        </div>
      )}
    </div>
  );
}

export function HistoryList({ entries }: { entries: HistoryEntry[] }) {
  if (entries.length === 0) {
    return <EmptyHint>No Raft history entries were found for this session.</EmptyHint>;
  }
  const rows = [...entries].reverse();
  return (
    <div className="pg-table-wrap pg-history-wrap">
      <table className="pg-table">
        <thead>
          <tr>
            <th>Index</th>
            <th>Kind</th>
            <th>Session</th>
          </tr>
        </thead>
        <tbody>
          {rows.map((entry) => (
            <tr key={`${entry.index}-${entry.kind}`}>
              <td className="pg-mono-sm">{entry.index}</td>
              <td className="pg-table-main">{entry.kind}</td>
              <td className="pg-mono-sm">{shortId(entry.session_id, 10)}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

export function CheckpointDetail({ checkpoint }: { checkpoint: Checkpoint }) {
  return (
    <div className="pg-meta-row">
      <Pill tone="blue" icon="history">
        {checkpoint.name}
      </Pill>
      <Pill>at index {checkpoint.at_index}</Pill>
      <span className="pg-mono-sm">session {shortId(checkpoint.session_id, 10)}</span>
    </div>
  );
}

export function SessionActionView({
  action,
  sessionId,
}: {
  action: "new" | "deleted" | "reset";
  sessionId: string;
}) {
  const copy =
    action === "new"
      ? "A fresh session was created on the cluster leader and is ready for prompts."
      : action === "deleted"
        ? "The previous session was deleted through Raft. A fresh session is ready for prompts."
        : "The 3-node cluster was reset and a fresh session is ready for prompts.";
  return (
    <div className="pg-session-action">
      <div className="pg-meta-row">
        <Pill tone="green" icon="check">
          {action === "new" ? "New session" : action === "deleted" ? "Session deleted" : "Cluster reset"}
        </Pill>
        <span className="pg-mono-sm">{sessionId}</span>
      </div>
      <p className="pg-muted">{copy}</p>
    </div>
  );
}

export function InfoRow({ label, value }: { label: string; value: ReactNode }) {
  return (
    <div className="pg-info-row">
      <span className="pg-info-label">{label}</span>
      <span className="pg-info-value">{value}</span>
    </div>
  );
}

export type IconMap = Partial<Record<string, IconName>>;
