"use client";

import { useEffect, useState } from "react";
import {
  getEntity,
  getGlobalConflicts,
  getGlobalEntity,
  getGlobalGraph,
  getGlobalSources,
  getKnowledge,
  getVisibility,
  setVisibility,
} from "../api";
import type {
  Conflict,
  GraphScope,
  KnowledgeGraphData,
  PathEdge,
  RelatedEntity,
  Visibility,
} from "../types";
import { GraphView } from "./GraphView";
import {
  ConflictsView,
  EmptyHint,
  Pill,
  RelatedListView,
  SourcesView,
  VisibilityView,
} from "./DataViews";
import { Icon } from "./icons";
import { PanelError, PanelHead, PanelLoading, PanelSection, panelErrorText } from "./PanelKit";

type MainState = {
  key: string;
  graph?: KnowledgeGraphData;
  visibility?: Visibility;
  conflicts?: Conflict[];
  error?: string;
};

type DetailState = {
  key: string;
  related?: RelatedEntity[];
  sources?: string[];
  error?: string;
};

export type GraphPanelProps = {
  sessionId: string;
  refreshKey: number;
  scope: GraphScope;
  onScopeChange: (scope: GraphScope) => void;
  selected: string | null;
  onSelectedChange: (name: string | null) => void;
  path: PathEdge[];
  onPathChange: (path: PathEdge[]) => void;
  graphNonce: number;
  onDataChanged: () => void;
};

export function GraphPanel({
  sessionId,
  refreshKey,
  scope,
  onScopeChange,
  selected,
  onSelectedChange,
  path,
  onPathChange,
  graphNonce,
  onDataChanged,
}: GraphPanelProps) {
  const [nonce, setNonce] = useState(0);
  const [mainState, setMainState] = useState<MainState | null>(null);
  const [detailState, setDetailState] = useState<DetailState | null>(null);
  const [visBusy, setVisBusy] = useState(false);
  const [actionError, setActionError] = useState<string | null>(null);

  const mainKey = `${sessionId}|${refreshKey}|${scope}|${graphNonce}|${nonce}`;
  const detailKey = selected ? `${mainKey}|${selected}` : "";
  const main = mainState && mainState.key === mainKey ? mainState : null;
  const detail = selected && detailState && detailState.key === detailKey ? detailState : null;

  useEffect(() => {
    let cancelled = false;
    void (async () => {
      try {
        const graph = scope === "global" ? await getGlobalGraph() : await getKnowledge(sessionId);
        let visibility: Visibility | undefined;
        let conflicts: Conflict[] | undefined;
        if (scope === "global") {
          try {
            conflicts = (await getGlobalConflicts()).conflicts;
          } catch {
            conflicts = [];
          }
        } else {
          try {
            visibility = (await getVisibility(sessionId)).visibility;
          } catch {
            visibility = "Private";
          }
        }
        if (!cancelled) {
          setMainState({ key: mainKey, graph, visibility, conflicts });
        }
      } catch (error) {
        if (!cancelled) {
          setMainState({ key: mainKey, error: panelErrorText(error) });
        }
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [mainKey, scope, sessionId]);

  useEffect(() => {
    if (!selected) return;
    const name = selected;
    let cancelled = false;
    void (async () => {
      try {
        if (scope === "global") {
          const res = await getGlobalEntity(name);
          let sources: string[] = [];
          try {
            sources = (await getGlobalSources(name)).sources;
          } catch {
            sources = [];
          }
          if (!cancelled) {
            setDetailState({ key: detailKey, related: res.related, sources });
          }
        } else {
          const res = await getEntity(sessionId, name);
          if (!cancelled) {
            setDetailState({ key: detailKey, related: res.related });
          }
        }
      } catch (error) {
        if (!cancelled) {
          setDetailState({ key: detailKey, error: panelErrorText(error) });
        }
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [detailKey, scope, selected, sessionId]);

  async function toggleVisibility() {
    if (visBusy || !main || !main.visibility) return;
    setVisBusy(true);
    setActionError(null);
    try {
      const next: Visibility = main.visibility === "Shared" ? "Private" : "Shared";
      await setVisibility(sessionId, next);
      setNonce((value) => value + 1);
      onDataChanged();
    } catch (error) {
      setActionError(panelErrorText(error));
    } finally {
      setVisBusy(false);
    }
  }

  const graph = main?.graph;
  const entityCount = graph ? graph.entities.length : 0;
  const edgeCount = graph ? graph.edges.length : 0;

  return (
    <div className="pg-panel">
      <PanelHead
        title="Knowledge graph"
        subtitle={
          scope === "global"
            ? "Global memory shared across sessions"
            : "Entities extracted from this session's messages"
        }
        onRefresh={() => setNonce((value) => value + 1)}
      />

      <div className="pg-seg-row">
        <div className="pg-seg" role="group" aria-label="Graph scope">
          <button
            type="button"
            className={scope === "session" ? "is-active" : ""}
            aria-pressed={scope === "session"}
            onClick={() => onScopeChange("session")}
          >
            <Icon name="graph" size={13} />
            Session
          </button>
          <button
            type="button"
            className={scope === "global" ? "is-active" : ""}
            aria-pressed={scope === "global"}
            onClick={() => onScopeChange("global")}
          >
            <Icon name="globe" size={13} />
            Global
          </button>
        </div>
        {main && !main.error && (
          <div className="pg-meta-row pg-meta-row-tight">
            <Pill>{entityCount} entities</Pill>
            <Pill>{edgeCount} relationships</Pill>
            {scope === "global" && main.conflicts && (
              <Pill tone={main.conflicts.length > 0 ? "amber" : "green"}>
                {main.conflicts.length} conflicts
              </Pill>
            )}
          </div>
        )}
      </div>

      {!main && <PanelLoading label="Loading knowledge graph" />}
      {main?.error && (
        <PanelError message={main.error} onRetry={() => setNonce((value) => value + 1)} />
      )}

      {main && !main.error && graph && (
        <>
          {scope === "session" && main.visibility && (
            <div className="pg-panel-section pg-visibility-row">
              <VisibilityView visibility={main.visibility} />
              <button
                type="button"
                className="pg-btn pg-btn-small"
                disabled={visBusy}
                onClick={() => {
                  void toggleVisibility();
                }}
              >
                {visBusy ? "Updating..." : main.visibility === "Shared" ? "Make private" : "Share session"}
              </button>
            </div>
          )}
          {actionError && <PanelError message={actionError} />}

          <div className="pg-graph-wrap">
            <GraphView
              graph={graph}
              selected={selected}
              onSelect={(name) => onSelectedChange(name)}
              path={path}
              height={320}
              ariaLabel={scope === "global" ? "Global knowledge graph" : "Session knowledge graph"}
              emptyMessage={
                scope === "global"
                  ? "Global memory has no entities yet. Share a session with extracted entities, wait a moment, then refresh."
                  : "No entities extracted yet. Extraction runs with the real provider after messages are written. Chat a few more turns, then refresh."
              }
            />
          </div>

          {path.length > 0 && (
            <div className="pg-path-strip">
              <span className="pg-path-strip-label">Highlighted path</span>
              <span className="pg-path-strip-chain">
                {path.map((edge, index) => (
                  <span key={`${edge.from}-${edge.to}-${index}`} className="pg-path-chip">
                    {edge.from} <em>{edge.relationship_type}</em> {edge.to}
                  </span>
                ))}
              </span>
              <button type="button" className="pg-link-btn" onClick={() => onPathChange([])}>
                Clear path
              </button>
            </div>
          )}

          {selected && (
            <PanelSection
              title={`Entity: ${selected}`}
              meta={
                <button type="button" className="pg-link-btn" onClick={() => onSelectedChange(null)}>
                  Clear selection
                </button>
              }
            >
              {!detail && <PanelLoading label="Loading entity relationships" />}
              {detail?.error && <PanelError message={detail.error} />}
              {detail && !detail.error && detail.related && (
                <div className="pg-stack">
                  <RelatedListView
                    related={detail.related}
                    onSelectEntity={(name) => onSelectedChange(name)}
                  />
                  {scope === "global" && (
                    <div>
                      <div className="pg-panel-sub">Sources</div>
                      <SourcesView sources={detail.sources || []} />
                    </div>
                  )}
                  {detail.related.length === 0 && (
                    <EmptyHint>
                      This entity exists in the graph but has no edges yet. Extraction may still be adding
                      relationships.
                    </EmptyHint>
                  )}
                </div>
              )}
            </PanelSection>
          )}

          {scope === "global" && main.conflicts && main.conflicts.length > 0 && (
            <PanelSection title="Relationship conflicts" meta={main.conflicts.length}>
              <ConflictsView conflicts={main.conflicts} />
            </PanelSection>
          )}

          {!selected && entityCount > 0 && (
            <p className="pg-muted pg-small">
              Click any node to inspect its relationships{scope === "global" ? " and provenance" : ""}.
            </p>
          )}
        </>
      )}
    </div>
  );
}
