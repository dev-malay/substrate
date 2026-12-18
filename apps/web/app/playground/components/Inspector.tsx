"use client";

import { useEffect, useState } from "react";
import {
  getCoreFacts,
  getDecisions,
  getMemories,
  getMessages,
  getOutcomeStats,
  getReliability,
  getSummaries,
} from "../api";
import { formatClock, parseContext, shortId } from "../format";
import { PIN_PROMPT } from "../prompt-catalog";
import type {
  ContextSnapshot,
  ControlStatus,
  Decision,
  GraphScope,
  InspectorTab,
  Memory,
  Message,
  OutcomeStats,
  PathEdge,
  ReliabilityRow,
  Summary,
} from "../types";
import { ClusterPanel, MetricsPanel } from "./ClusterPanels";
import {
  ContextBreakdown,
  ContextMeta,
  ContextRaw,
  DecisionList,
  EmptyHint,
  OutcomeStatsView,
  Pill,
  ReliabilityTable,
  ScorePill,
  SummaryCard,
} from "./DataViews";
import { GraphPanel } from "./GraphPanel";
import { Icon, type IconName } from "./icons";
import { PanelError, PanelHead, PanelLoading, PanelSection, panelErrorText } from "./PanelKit";

const TABS: Array<{ id: InspectorTab; label: string; icon: IconName }> = [
  { id: "context", label: "Context", icon: "layers" },
  { id: "graph", label: "Graph", icon: "graph" },
  { id: "learning", label: "Learning", icon: "brain" },
  { id: "cluster", label: "Cluster", icon: "server" },
  { id: "metrics", label: "Metrics", icon: "gauge" },
];

export type InspectorProps = {
  sessionId: string | null;
  activeTab: InspectorTab;
  onTabChange: (tab: InspectorTab) => void;
  refreshKey: number;
  contextSnapshot: ContextSnapshot | null;
  controlStatus: ControlStatus | null;
  statusError: string | null;
  onControlRefresh: () => Promise<void>;
  onDataChanged: () => void;
  onPrompt: (prompt: string) => void;
  busy: boolean;
  graphScope: GraphScope;
  onGraphScopeChange: (scope: GraphScope) => void;
  graphSelected: string | null;
  onGraphSelectedChange: (name: string | null) => void;
  graphPath: PathEdge[];
  onGraphPathChange: (path: PathEdge[]) => void;
  graphNonce: number;
};

type ContextData = {
  facts: string[];
  messages: Message[];
  memories: Memory[];
  summaries: Summary[];
};

type ContextState = {
  key: string;
  data?: ContextData;
  error?: string;
};

function ContextPanel({
  sessionId,
  refreshKey,
  contextSnapshot,
  controlStatus,
  onPrompt,
  busy,
}: {
  sessionId: string;
  refreshKey: number;
  contextSnapshot: ContextSnapshot | null;
  controlStatus: ControlStatus | null;
  onPrompt: (prompt: string) => void;
  busy: boolean;
}) {
  const [nonce, setNonce] = useState(0);
  const [state, setState] = useState<ContextState | null>(null);
  const key = `${sessionId}|${refreshKey}|${nonce}`;
  const data = state && state.key === key ? state : null;

  useEffect(() => {
    let cancelled = false;
    void (async () => {
      try {
        const [facts, messages, memories, summaries] = await Promise.all([
          getCoreFacts(sessionId),
          getMessages(sessionId),
          getMemories(sessionId),
          getSummaries(sessionId),
        ]);
        if (!cancelled) {
          setState({ key, data: { facts, messages, memories, summaries } });
        }
      } catch (error) {
        if (!cancelled) {
          setState({ key, error: panelErrorText(error) });
        }
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [key, sessionId]);

  const parsed = contextSnapshot ? parseContext(contextSnapshot.context) : null;
  const config = controlStatus?.providers?.config;
  const threshold =
    config?.consolidation_threshold ??
    controlStatus?.playground_config?.consolidation_threshold ??
    "n/a";
  const targetWindow =
    config?.consolidation_target_window ??
    controlStatus?.playground_config?.consolidation_target_window ??
    "n/a";

  return (
    <div className="pg-panel">
      <PanelHead
        title="Context"
        subtitle="What Substrate would hand the model on the next turn"
        onRefresh={() => setNonce((value) => value + 1)}
      />

      {!data && <PanelLoading label="Loading context, facts, and working memory" />}
      {data?.error && (
        <PanelError message={data.error} onRetry={() => setNonce((value) => value + 1)} />
      )}

      {data?.data && (
        <>
          <PanelSection
            title="Latest assembled context"
            meta={
              <button
                type="button"
                className="pg-link-btn"
                disabled={busy}
                onClick={() => onPrompt("Assemble context")}
              >
                Assemble again
              </button>
            }
          >
            {contextSnapshot && parsed ? (
              <div className="pg-stack">
                <ContextMeta snapshot={contextSnapshot} parsed={parsed} />
                <ContextBreakdown parsed={parsed} compact />
                <ContextRaw raw={contextSnapshot.context} />
              </div>
            ) : (
              <div className="pg-stack">
                <EmptyHint>
                  No context has been assembled in this browser session yet. Assemble it, or send any chat prompt,
                  and the exact prompt handed to the model appears here.
                </EmptyHint>
                <div>
                  <button
                    type="button"
                    className="pg-btn pg-btn-small"
                    disabled={busy}
                    onClick={() => onPrompt("Assemble context")}
                  >
                    Assemble context
                  </button>
                </div>
              </div>
            )}
          </PanelSection>

          <PanelSection title="Core facts" meta={`${data.data.facts.length} pinned`}>
            {data.data.facts.length === 0 ? (
              <div className="pg-stack">
                <EmptyHint>No core facts pinned yet. Core facts are always placed at the top of assembled context.</EmptyHint>
                <div>
                  <button
                    type="button"
                    className="pg-btn pg-btn-small"
                    disabled={busy}
                    onClick={() => onPrompt(PIN_PROMPT)}
                  >
                    Pin a core fact
                  </button>
                </div>
              </div>
            ) : (
              <ul className="pg-list">
                {data.data.facts.map((fact, index) => (
                  <li key={`${index}-${fact}`} className="pg-list-row">
                    <span className="pg-dot pg-dot-green" />
                    <span>{fact}</span>
                  </li>
                ))}
              </ul>
            )}
          </PanelSection>

          <PanelSection
            title="Working messages"
            meta={`${data.data.messages.length} messages · threshold ${threshold} · window ${targetWindow}`}
          >
            {data.data.messages.length === 0 ? (
              <EmptyHint>No working messages yet. Send a chat prompt to start storing turns.</EmptyHint>
            ) : (
              <ul className="pg-message-list">
                {data.data.messages.map((message) => (
                  <li key={message.id} className="pg-message-row">
                    <span className={`pg-role pg-role-${message.role}`}>{message.role}</span>
                    <div className="pg-message-body">
                      <div className="pg-message-text">{message.content}</div>
                      <div className="pg-message-meta">
                        <span className="pg-mono-sm">{shortId(message.id, 10)}</span>
                        <span>{formatClock(message.timestamp)}</span>
                        {message.embeddingStatus && message.embeddingStatus !== "completed" && (
                          <Pill tone={message.embeddingStatus === "failed" ? "red" : "amber"}>
                            embedding {message.embeddingStatus}
                          </Pill>
                        )}
                      </div>
                    </div>
                  </li>
                ))}
              </ul>
            )}
            <p className="pg-muted pg-small pg-mt">
              When working messages exceed {threshold}, the scheduler asks the real summarizer to compact older turns
              and keep a target window of {targetWindow}.
            </p>
          </PanelSection>

          <PanelSection title="Summaries" meta={`${data.data.summaries.length} stored`}>
            {data.data.summaries.length === 0 ? (
              <EmptyHint>
                No summaries yet. Chat past the threshold, then ask "Summarize the conversation".
              </EmptyHint>
            ) : (
              <ul className="pg-summary-list">
                {[...data.data.summaries]
                  .slice()
                  .reverse()
                  .map((summary) => (
                    <li key={summary.id}>
                      <SummaryCard summary={summary} />
                    </li>
                  ))}
              </ul>
            )}
          </PanelSection>

          <PanelSection title="Working memories and scores" meta={`${data.data.memories.length} embedded`}>
            {data.data.memories.length === 0 ? (
              <EmptyHint>
                No embedded memories in the session vector store yet. Teach a fact, or send a message with
                embeddings configured in apps/api/.env.
              </EmptyHint>
            ) : (
              <>
                <ul className="pg-memory-list">
                  {data.data.memories.slice(0, 12).map((memory) => (
                    <li key={memory.memory_id} className="pg-memory-row">
                      <div className="pg-memory-text">{memory.text}</div>
                      <div className="pg-memory-meta">
                        <span className="pg-mono-sm">{shortId(memory.memory_id, 10)}</span>
                        <ScorePill score={memory.score} />
                      </div>
                    </li>
                  ))}
                </ul>
                {data.data.memories.length > 12 && (
                  <p className="pg-muted pg-small">And {data.data.memories.length - 12} more memories in working memory.</p>
                )}
              </>
            )}
          </PanelSection>
        </>
      )}
    </div>
  );
}

type LearningData = {
  decisions: Decision[];
  reliability: ReliabilityRow[];
  memoryTexts: Record<string, string>;
  outcomeStats: OutcomeStats;
};

type LearningState = {
  key: string;
  data?: LearningData;
  error?: string;
};

const LEARNING_SHORTCUTS: Array<{ label: string; prompt: string }> = [
  { label: "Positive feedback x6", prompt: "Give positive feedback 6 times on the renewal code memory" },
  { label: "Negative feedback x2", prompt: "Give negative feedback 2 times on the renewal code memory" },
  { label: "Record decision", prompt: "Record decision: Send the renewal reminder to Quillon Labs" },
  { label: "Good outcome", prompt: "Record outcome: success, reply came back same day" },
];

function LearningPanel({
  sessionId,
  refreshKey,
  onPrompt,
  busy,
}: {
  sessionId: string;
  refreshKey: number;
  onPrompt: (prompt: string) => void;
  busy: boolean;
}) {
  const [nonce, setNonce] = useState(0);
  const [state, setState] = useState<LearningState | null>(null);
  const key = `${sessionId}|${refreshKey}|${nonce}`;
  const data = state && state.key === key ? state : null;

  useEffect(() => {
    let cancelled = false;
    void (async () => {
      try {
        const [decisions, reliability, memories, outcomeStats] = await Promise.all([
          getDecisions(sessionId),
          getReliability(sessionId),
          getMemories(sessionId),
          getOutcomeStats(),
        ]);
        const memoryTexts: Record<string, string> = {};
        for (const memory of memories) memoryTexts[memory.memory_id] = memory.text;
        if (!cancelled) {
          setState({ key, data: { decisions, reliability, memoryTexts, outcomeStats } });
        }
      } catch (error) {
        if (!cancelled) {
          setState({ key, error: panelErrorText(error) });
        }
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [key, sessionId]);

  return (
    <div className="pg-panel">
      <PanelHead
        title="Learning loop"
        subtitle="Decisions, attached actions, outcomes, and memory reliability"
        onRefresh={() => setNonce((value) => value + 1)}
      />

      {!data && <PanelLoading label="Loading decisions, reliability, and outcome stats" />}
      {data?.error && (
        <PanelError message={data.error} onRetry={() => setNonce((value) => value + 1)} />
      )}

      {data?.data && (
        <>
          <p className="pg-panel-note">
            Explicit feedback nudges a memory score with an EMA step. Recording an outcome also reweights the memories
            linked to that decision, so future context favors what worked.
          </p>

          <PanelSection title="Prompt shortcuts">
            <div className="pg-chip-row">
              {LEARNING_SHORTCUTS.map((shortcut) => (
                <button
                  key={shortcut.prompt}
                  type="button"
                  className="pg-chip-btn"
                  disabled={busy}
                  onClick={() => onPrompt(shortcut.prompt)}
                  title={shortcut.prompt}
                >
                  <Icon name="arrow-right" size={12} />
                  {shortcut.label}
                </button>
              ))}
            </div>
          </PanelSection>

          <PanelSection title="Decisions" meta={`${data.data.decisions.length} recorded`}>
            <DecisionList decisions={data.data.decisions} memoryTexts={data.data.memoryTexts} />
          </PanelSection>

          <PanelSection
            title="Memory reliability"
            meta={`${data.data.reliability.length} memories with outcomes`}
          >
            <ReliabilityTable
              reliability={data.data.reliability}
              memoryTexts={data.data.memoryTexts}
            />
          </PanelSection>

          <PanelSection title="Outcome stats" meta="global across sessions on this node">
            <OutcomeStatsView stats={data.data.outcomeStats} />
          </PanelSection>
        </>
      )}
    </div>
  );
}

export function Inspector({
  sessionId,
  activeTab,
  onTabChange,
  refreshKey,
  contextSnapshot,
  controlStatus,
  statusError,
  onControlRefresh,
  onDataChanged,
  onPrompt,
  busy,
  graphScope,
  onGraphScopeChange,
  graphSelected,
  onGraphSelectedChange,
  graphPath,
  onGraphPathChange,
  graphNonce,
}: InspectorProps) {
  return (
    <div className="pg-inspector">
      <div className="pg-tabs" role="tablist" aria-label="Playground inspector">
        {TABS.map((tab) => (
          <button
            key={tab.id}
            type="button"
            role="tab"
            aria-selected={activeTab === tab.id}
            className={`pg-tab ${activeTab === tab.id ? "is-active" : ""}`}
            disabled={!sessionId && tab.id !== "metrics"}
            onClick={() => onTabChange(tab.id)}
          >
            <Icon name={tab.icon} size={14} />
            <span>{tab.label}</span>
          </button>
        ))}
      </div>

      <div className="pg-panel-scroll" role="tabpanel">
        {activeTab === "context" &&
          (sessionId ? (
            <ContextPanel
              sessionId={sessionId}
              refreshKey={refreshKey}
              contextSnapshot={contextSnapshot}
              controlStatus={controlStatus}
              onPrompt={onPrompt}
              busy={busy}
            />
          ) : (
            <PanelLoading label="Waiting for a session" />
          ))}

        {activeTab === "graph" &&
          (sessionId ? (
            <GraphPanel
              sessionId={sessionId}
              refreshKey={refreshKey}
              scope={graphScope}
              onScopeChange={onGraphScopeChange}
              selected={graphSelected}
              onSelectedChange={onGraphSelectedChange}
              path={graphPath}
              onPathChange={onGraphPathChange}
              graphNonce={graphNonce}
              onDataChanged={onDataChanged}
            />
          ) : (
            <PanelLoading label="Waiting for a session" />
          ))}

        {activeTab === "learning" &&
          (sessionId ? (
            <LearningPanel
              sessionId={sessionId}
              refreshKey={refreshKey}
              onPrompt={onPrompt}
              busy={busy}
            />
          ) : (
            <PanelLoading label="Waiting for a session" />
          ))}

        {activeTab === "cluster" && (
          <ClusterPanel
            status={controlStatus}
            statusError={statusError}
            onControlRefresh={onControlRefresh}
            onPrompt={onPrompt}
            busy={busy}
          />
        )}

        {activeTab === "metrics" && <MetricsPanel refreshKey={refreshKey} />}
      </div>
    </div>
  );
}
