"use client";

import { Fragment, type ReactNode } from "react";
import type { ChatData } from "../types";
import { formatDuration, formatScore, parseContext, shortId } from "../format";
import { GraphView } from "./GraphView";
import {
  ClusterSummaryView,
  HelpCard,
  LogsList,
  MetricsExplorer,
  ProvidersView,
  ReplicationView,
} from "./ClusterViews";
import {
  CheckpointDetail,
  CheckpointTable,
  ConflictsView,
  ContextBreakdown,
  ContextMeta,
  ContextRaw,
  CopyButton,
  DecisionList,
  DiffView,
  EmptyHint,
  FeedbackView,
  HistoryList,
  OutcomeStatsView,
  Pill,
  RelatedListView,
  ReliabilityTable,
  ScorePill,
  SearchResultsView,
  SectionTitle,
  SessionActionView,
  SourcesView,
  StateView,
  SummariesView,
  SummaryStatusView,
  VisibilityView,
} from "./DataViews";
import { Icon } from "./icons";

function renderInlineAnswer(text: string): ReactNode[] {
  const nodes: ReactNode[] = [];
  const pattern = /(\*\*[^*\n]+\*\*|`[^`\n]+`)/g;
  let lastIndex = 0;
  let match: RegExpExecArray | null;
  let key = 0;
  while ((match = pattern.exec(text)) !== null) {
    if (match.index > lastIndex) {
      nodes.push(<Fragment key={key++}>{text.slice(lastIndex, match.index)}</Fragment>);
    }
    const token = match[0];
    if (token.startsWith("**")) {
      nodes.push(<strong key={key++}>{token.slice(2, -2)}</strong>);
    } else {
      nodes.push(<code key={key++}>{token.slice(1, -1)}</code>);
    }
    lastIndex = match.index + token.length;
  }
  if (lastIndex < text.length) {
    nodes.push(<Fragment key={key++}>{text.slice(lastIndex)}</Fragment>);
  }
  return nodes;
}

function AnswerText({ text }: { text: string }) {
  return <div className="pg-answer">{renderInlineAnswer(text)}</div>;
}

function ChatAnswerView({
  data,
  onPrompt,
}: {
  data: Extract<ChatData, { kind: "chat" }>;
  onPrompt?: (prompt: string) => void;
}) {
  const plain = data.plainAnswer;
  const modelLabel = `${data.provider}${data.model ? ` / ${data.model}` : ""}`;
  return (
    <div className="pg-chat-data">
      {data.compare ? (
        <div className="pg-compare-grid">
          <div className="pg-compare-col pg-compare-memory">
            <div className="pg-compare-head">
              <Pill tone="green" icon="layers">
                With Substrate memory
              </Pill>
              <span className="pg-muted pg-small">{formatDuration(data.durationMs)}</span>
            </div>
            <AnswerText text={data.answer} />
          </div>
          <div className="pg-compare-col pg-compare-plain">
            <div className="pg-compare-head">
              <Pill tone="neutral" icon="chat">
                Without memory
              </Pill>
              <span className="pg-muted pg-small">
                {data.plainDurationMs !== undefined ? formatDuration(data.plainDurationMs) : "n/a"}
              </span>
            </div>
            <AnswerText text={plain || "The plain model call returned no answer."} />
          </div>
        </div>
      ) : (
        <div className="pg-answer-block">
          <AnswerText text={data.answer} />
          <div className="pg-answer-actions">
            <CopyButton text={data.answer} label="Copy answer" />
          </div>
        </div>
      )}

      {(data.embeddingNote || !data.replyStored) && (
        <div className="pg-note pg-note-amber">
          {data.embeddingNote}
          {!data.replyStored ? " The assistant reply was not stored back into the session." : ""}
        </div>
      )}

      <details className="pg-details pg-model-details">
        <summary>
          <Icon name="info" size={13} />
          Model call details
        </summary>
        <div className="pg-details-body">
          <div className="pg-meta-row">
            <Pill tone="blue">{modelLabel}</Pill>
            <Pill>{formatDuration(data.durationMs)} with memory</Pill>
            {data.compare && data.plainDurationMs !== undefined && (
              <Pill>{formatDuration(data.plainDurationMs)} without memory</Pill>
            )}
            <Pill tone="violet">{data.memoriesUsed} memories recalled</Pill>
            <Pill tone="green">{data.contextLines.facts} facts in context</Pill>
            <Pill>{data.contextLines.recent} recent turns</Pill>
            {data.queryId && <span className="pg-mono-sm">query {shortId(data.queryId, 10)}</span>}
          </div>
          <p className="pg-muted pg-small">
            {data.compare
              ? "Both answers came from the same chat provider. The memory answer included the Substrate context below."
              : "The answer used the Substrate context assembled for this turn. Open the context below to read it."}
          </p>
        </div>
      </details>

      {data.contextRaw.trim() ? (
        <ContextRaw raw={data.contextRaw} label="Context the model received" />
      ) : (
        <EmptyHint>No Substrate context was attached to this model call.</EmptyHint>
      )}

      {!data.compare && onPrompt && (
        <div className="pg-inline-row">
          <button
            type="button"
            className="pg-link-btn"
            onClick={() =>
              onPrompt(
                `Compare with and without Substrate: What do you remember that helps answer this question?`,
              )
            }
          >
            Compare with and without Substrate
          </button>
        </div>
      )}
    </div>
  );
}

export function ChatDataView({
  data,
  onPrompt,
}: {
  data: ChatData;
  onPrompt?: (prompt: string) => void;
}) {
  switch (data.kind) {
    case "chat":
      return <ChatAnswerView data={data} onPrompt={onPrompt} />;

    case "fact":
      return (
        <div className="pg-fact-view">
          <span className="pg-dot pg-dot-green" />
          <span>{data.fact}</span>
        </div>
      );

    case "search":
      return (
        <div className="pg-search-view">
          <div className="pg-meta-row">
            <Pill tone="violet" icon="search">
              {data.query}
            </Pill>
            <Pill>{data.results.length} results</Pill>
          </div>
          <SearchResultsView results={data.results} />
        </div>
      );

    case "context": {
      const parsed = data.parsed || parseContext(data.snapshot.context);
      return (
        <div className="pg-context-view">
          <ContextMeta snapshot={data.snapshot} parsed={parsed} />
          <ContextBreakdown parsed={parsed} />
          <ContextRaw raw={data.snapshot.context} />
        </div>
      );
    }

    case "graph":
      return (
        <div className="pg-graph-card">
          <div className="pg-meta-row">
            <Pill tone="violet" icon="graph">
              {data.scope === "global" ? "Global memory graph" : "Session knowledge graph"}
            </Pill>
            <Pill>{data.graph.entities.length} entities</Pill>
            <Pill>{data.graph.edges.length} relationships</Pill>
            {data.conflictCount !== undefined && (
              <Pill tone={data.conflictCount > 0 ? "amber" : "green"}>
                {data.conflictCount} conflicts
              </Pill>
            )}
          </div>
          <GraphView
            graph={data.graph}
            height={240}
            emptyMessage={
              data.scope === "global"
                ? "Global memory is empty. Share a session whose graph has extracted entities, then look again."
                : "No entities extracted yet. Background extraction runs after messages are written, so try again in a moment."
            }
            ariaLabel={data.scope === "global" ? "Global knowledge graph" : "Session knowledge graph"}
          />
          {data.scope === "global" && data.conflictCount !== undefined && data.conflictCount > 0 && (
            <p className="pg-muted pg-small">
              The global graph keeps every relationship from shared sessions; conflicts mark entities that point to
              multiple targets. Open the Graph tab to inspect them.
            </p>
          )}
        </div>
      );

    case "entity":
      return (
        <div className="pg-entity-view">
          <div className="pg-meta-row">
            <Pill tone="violet" icon="graph">
              {data.name}
            </Pill>
            <Pill>{data.scope === "global" ? "global memory" : "session graph"}</Pill>
            <Pill>{data.related.length} relationships</Pill>
          </div>
          <RelatedListView related={data.related} />
          {data.scope === "global" && (
            <div>
              <SectionTitle right={data.sources?.length ?? 0}>Provenance</SectionTitle>
              <SourcesView sources={data.sources || []} />
            </div>
          )}
        </div>
      );

    case "path":
      return (
        <div className="pg-path-view">
          <div className="pg-meta-row">
            <Pill tone={data.path.length > 0 ? "green" : "amber"} icon="link">
              {data.from} → {data.to}
            </Pill>
            <Pill>{data.scope === "global" ? "global memory" : "session graph"}</Pill>
            <Pill>{data.path.length} hops</Pill>
          </div>
          {data.path.length === 0 ? (
            <EmptyHint>
              No directed path from "{data.from}" to "{data.to}" in the {data.scope === "global" ? "global" : "session"}{" "}
              graph.
            </EmptyHint>
          ) : (
            <ol className="pg-path-list">
              {data.path.map((edge, index) => (
                <li key={`${edge.from}-${edge.to}-${index}`} className="pg-path-edge">
                  <span className="pg-path-node">{edge.from}</span>
                  <span className="pg-rel-type">{edge.relationship_type}</span>
                  <span className="pg-path-node">{edge.to}</span>
                </li>
              ))}
            </ol>
          )}
          <GraphView
            graph={data.graph}
            path={data.path}
            height={250}
            emptyMessage="The graph has no entities to draw."
            ariaLabel={`Path from ${data.from} to ${data.to}`}
          />
        </div>
      );

    case "sources":
      return (
        <div className="pg-sources-view">
          <div className="pg-meta-row">
            <Pill tone="violet" icon="globe">
              {data.entity}
            </Pill>
            <Pill>{data.sources.length} sources</Pill>
          </div>
          <SourcesView sources={data.sources} />
        </div>
      );

    case "conflicts":
      return (
        <div className="pg-conflicts-view">
          <div className="pg-meta-row">
            <Pill tone={data.conflicts.length > 0 ? "amber" : "green"} icon="alert">
              {data.conflicts.length} conflicts
            </Pill>
          </div>
          <ConflictsView conflicts={data.conflicts} />
        </div>
      );

    case "visibility":
      return <VisibilityView visibility={data.visibility} />;

    case "feedback":
      return (
        <FeedbackView
          memory={data.memory}
          signal={data.signal}
          count={data.count}
          before={data.before}
          after={data.after}
          applied={data.applied}
        />
      );

    case "decision":
      return (
        <div className="pg-decision-card">
          <div className="pg-decision-head">
            <span className="pg-decision-choice">{data.choice}</span>
            <Pill tone="amber">{data.status}</Pill>
          </div>
          <div className="pg-meta-row">
            <span className="pg-mono-sm">{data.decisionId}</span>
            <Pill>confidence {Math.round(data.confidence * 100)}%</Pill>
            <Pill tone="violet">{data.linkedMemories} linked memories</Pill>
          </div>
          <p className="pg-muted pg-small">
            The decision is linked to the memories retrieved in its context. Attach an action and record an outcome to
            close the learning loop.
          </p>
        </div>
      );

    case "action":
      return (
        <div className="pg-action-view">
          <div className="pg-meta-row">
            <Pill tone="blue" icon="pulse">
              {data.actionKind}
            </Pill>
            <span className="pg-mono-sm">decision {shortId(data.decisionId, 12)}</span>
            {data.decisionChoice && <Pill>{data.decisionChoice}</Pill>}
          </div>
          <div className="pg-detail-text">{data.detail}</div>
        </div>
      );

    case "outcome":
      return (
        <div className="pg-outcome-view">
          <div className="pg-meta-row">
            <Pill tone={data.success ? "green" : "red"} icon={data.success ? "check" : "alert"}>
              {data.success ? "success" : "failure"}
            </Pill>
            <Pill tone="violet">{data.reweighted} memories reweighted</Pill>
            {typeof data.profit === "number" && <Pill>profit {data.profit}</Pill>}
            <span className="pg-mono-sm">decision {shortId(data.decisionId, 12)}</span>
            {data.decisionChoice && <Pill>{data.decisionChoice}</Pill>}
          </div>
          {data.note && <div className="pg-detail-text">{data.note}</div>}
          <p className="pg-muted pg-small">
            Outcome reweighting raises or lowers the retrieval scores of memories linked to the decision, and updates
            reliability stats.
          </p>
        </div>
      );

    case "decisions":
      return (
        <div className="pg-decisions-view">
          <DecisionList
            decisions={data.decisions}
            memoryTexts={data.memoryTexts}
            limit={5}
          />
          <details className="pg-details">
            <summary>
              <span>Reliability and outcome stats</span>
            </summary>
            <div className="pg-details-body pg-stack">
              <div>
                <SectionTitle>Memory reliability</SectionTitle>
                <ReliabilityTable reliability={data.reliability} memoryTexts={data.memoryTexts} />
              </div>
              <div>
                <SectionTitle>Outcome stats</SectionTitle>
                <OutcomeStatsView stats={data.outcomeStats} />
              </div>
            </div>
          </details>
        </div>
      );

    case "reliability":
      return (
        <div className="pg-reliability-view pg-stack">
          <ReliabilityTable reliability={data.reliability} memoryTexts={data.memoryTexts} />
          <div>
            <SectionTitle>Outcome stats</SectionTitle>
            <OutcomeStatsView stats={data.outcomeStats} />
          </div>
          <div className="pg-meta-row">
            <Pill tone="blue">{data.decisions.length} decisions recorded</Pill>
            <Pill tone="violet">{data.reliability.length} memories with outcomes</Pill>
          </div>
        </div>
      );

    case "summary":
      return (
        <div className="pg-summary-view-wrap">
          <SummaryStatusView
            summary={data.summary}
            status={data.status}
            messageCount={data.messageCount}
            threshold={data.threshold}
            window={data.window}
          />
          {data.status === "not_enough" && onPrompt && (
            <button
              type="button"
              className="pg-link-btn"
              onClick={() => onPrompt("Summarize the conversation")}
            >
              Try summarizing again
            </button>
          )}
          {data.status === "timeout" && onPrompt && (
            <button type="button" className="pg-link-btn" onClick={() => onPrompt("Show summaries")}>
              Show summaries
            </button>
          )}
        </div>
      );

    case "summaries":
      return (
        <SummariesView
          summaries={data.summaries}
          messageCount={data.messageCount}
          threshold={data.threshold}
          window={data.window}
        />
      );

    case "checkpoint":
      return (
        <div className="pg-checkpoint-view">
          <CheckpointDetail checkpoint={data.checkpoint} />
          <p className="pg-muted pg-small">
            A checkpoint records the Raft log index with a name. Later you can reconstruct the session state at this
            point.
          </p>
        </div>
      );

    case "checkpoints":
      return <CheckpointTable checkpoints={data.checkpoints} onPrompt={onPrompt} />;

    case "state":
      return <StateView state={data.state} label={data.label} />;

    case "diff":
      return <DiffView diff={data.diff} from={data.from} to={data.to} />;

    case "history":
      return <HistoryList entries={data.entries} />;

    case "metrics":
      return <MetricsExplorer text={data.text} />;

    case "info":
      return <ProvidersView info={data.info} chat={data.chat} />;

    case "cluster":
      return (
        <ClusterSummaryView
          status={data.status}
          headline={data.headline}
          waitNote={data.waitNote}
        />
      );

    case "replication":
      return (
        <ReplicationView
          rows={data.rows}
          hops={data.hops}
          probeText={data.probeText}
          verified={data.verified}
          leaderId={data.leaderId}
          probeId={data.probeId}
        />
      );

    case "logs":
      return <LogsList entries={data.entries} />;

    case "help":
      return <HelpCard onPrompt={onPrompt} />;

    case "session":
      return <SessionActionView action={data.action} sessionId={data.sessionId} />;

    default: {
      const exhaustive: never = data;
      void exhaustive;
      return <EmptyHint>Unsupported result.</EmptyHint>;
    }
  }
}

export { formatScore };
