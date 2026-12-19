"use client";

import { useEffect, useState } from "react";
import { controlNodeAction, getChatInfo, getInfo, getMetrics } from "../api";
import { summarizeClusterStatus } from "../format";
import type {
  ChatInfo,
  ClusterNodeView,
  ControlStatus,
  ProvidersInfo,
} from "../types";
import {
  ClusterSummaryView,
  LogsList,
  MetricsExplorer,
  ProvidersView,
  clusterNodeRole,
} from "./ClusterViews";
import { toneClass } from "./DataViews";
import { Icon } from "./icons";
import { PanelError, PanelHead, PanelLoading, PanelSection, panelErrorText } from "./PanelKit";

const CLUSTER_SHORTCUTS: Array<{ label: string; prompt: string }> = [
  { label: "Cluster status", prompt: "Show cluster status" },
  { label: "Replication check", prompt: "Run replication check" },
  {
    label: "Write via follower",
    prompt: "Send through a follower: Remember that the backup contact is Ivo.",
  },
  { label: "Kill the leader", prompt: "Kill the leader" },
  { label: "Restart the leader", prompt: "Restart the leader" },
  { label: "Node logs", prompt: "Show cluster logs" },
];

export type ClusterPanelProps = {
  status: ControlStatus | null;
  statusError: string | null;
  onControlRefresh: () => Promise<void>;
  onPrompt: (prompt: string) => void;
  busy: boolean;
};

export function ClusterPanel({
  status,
  statusError,
  onControlRefresh,
  onPrompt,
  busy,
}: ClusterPanelProps) {
  const [refreshing, setRefreshing] = useState(false);
  const [nodeBusy, setNodeBusy] = useState<number | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);

  async function refresh() {
    setRefreshing(true);
    try {
      await onControlRefresh();
    } catch (error) {
      setActionError(panelErrorText(error));
    } finally {
      setRefreshing(false);
    }
  }

  async function runNodeAction(node: ClusterNodeView, action: "start" | "stop" | "restart") {
    if (nodeBusy !== null) return;
    setNodeBusy(node.id);
    setActionError(null);
    try {
      await controlNodeAction(node.id, action);
      await onControlRefresh();
    } catch (error) {
      setActionError(panelErrorText(error));
    } finally {
      setNodeBusy(null);
    }
  }

  const summary = status ? summarizeClusterStatus(status) : null;
  const logs = status?.logs || [];
  const controlsDisabled = nodeBusy !== null || refreshing || busy;

  return (
    <div className="pg-panel">
      <PanelHead
        title="Cluster and Raft"
        subtitle="Three live nodes on local ports 3200 to 3202, driven by the control server on 3199"
        onRefresh={() => {
          void refresh();
        }}
      >
        {refreshing && <span className="pg-spinner" aria-hidden="true" />}
      </PanelHead>

      {statusError && !status && (
        <PanelError
          message={statusError}
          onRetry={() => {
            void refresh();
          }}
        />
      )}
      {statusError && status && (
        <div className="pg-note pg-note-amber">Status refresh failed: {statusError}</div>
      )}
      {!status && !statusError && <PanelLoading label="Reading cluster status from the control server" />}

      {status && summary && (
        <>
          <PanelSection title="Cluster health" meta={`term ${summary.leader?.cluster?.term ?? "none"}`}>
            <ClusterSummaryView
              status={status}
              headline={summary.headline}
              waitNote={summary.note}
            />
          </PanelSection>

          {actionError && <PanelError message={actionError} />}

          <PanelSection title="Node actions" meta="control server 127.0.0.1:3199">
            <div className="pg-node-actions">
              {status.nodes.map((node) => {
                const running = node.running || node.online;
                const working = nodeBusy === node.id;
                const role = clusterNodeRole(node);
                return (
                  <div key={node.id} className="pg-node-action-row">
                    <div className="pg-node-action-info">
                      <div className="pg-node-action-title">
                        <span className="pg-node-action-name">Node {node.id}</span>
                        <span className={`pg-pill ${toneClass(role.tone)}`}>{role.label}</span>
                      </div>
                      <span className="pg-node-action-meta">
                        HTTP :{node.port} · gRPC :{node.grpc_port} · PID {node.pid ?? "none"}
                      </span>
                    </div>
                    <div className="pg-node-action-buttons">
                      {running ? (
                        <>
                          <button
                            type="button"
                            className="pg-btn pg-btn-small pg-btn-danger"
                            disabled={controlsDisabled}
                            onClick={() => {
                              void runNodeAction(node, "stop");
                            }}
                          >
                            {working ? "Working..." : "Stop"}
                          </button>
                          <button
                            type="button"
                            className="pg-btn pg-btn-small"
                            disabled={controlsDisabled}
                            onClick={() => {
                              void runNodeAction(node, "restart");
                            }}
                          >
                            Restart
                          </button>
                        </>
                      ) : (
                        <button
                          type="button"
                          className="pg-btn pg-btn-small pg-btn-primary"
                          disabled={controlsDisabled}
                          onClick={() => {
                            void runNodeAction(node, "start");
                          }}
                        >
                          {working ? "Working..." : "Start"}
                        </button>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
            <p className="pg-muted pg-small pg-mt">
              A stopped node loses its vote until it is started again. Raft keeps serving writes while a majority of
              two nodes is online. Resetting the whole cluster is available as a prompt: "Reset cluster".
            </p>
          </PanelSection>

          <PanelSection title="Prompt shortcuts">
            <div className="pg-chip-row">
              {CLUSTER_SHORTCUTS.map((shortcut) => (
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

          <PanelSection title="Node logs" meta={`${logs.length} recent lines`}>
            <LogsList entries={logs} />
          </PanelSection>
        </>
      )}
    </div>
  );
}

type RuntimeState = {
  key: string;
  info?: ProvidersInfo;
  chat?: ChatInfo;
  metrics?: string;
  error?: string;
};

export type MetricsPanelProps = {
  refreshKey: number;
};

export function MetricsPanel({ refreshKey }: MetricsPanelProps) {
  const [nonce, setNonce] = useState(0);
  const [state, setState] = useState<RuntimeState | null>(null);
  const key = `${refreshKey}|${nonce}`;
  const data = state && state.key === key ? state : null;

  useEffect(() => {
    let cancelled = false;
    void (async () => {
      try {
        const [info, chat, metrics] = await Promise.all([getInfo(), getChatInfo(), getMetrics()]);
        if (!cancelled) {
          setState({ key, info, chat, metrics: metrics.text });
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
  }, [key]);

  return (
    <div className="pg-panel">
      <PanelHead
        title="Runtime and metrics"
        subtitle="Real provider configuration and Prometheus metrics from the active node"
        onRefresh={() => setNonce((value) => value + 1)}
      />
      {!data && <PanelLoading label="Reading providers and metrics" />}
      {data?.error && (
        <PanelError message={data.error} onRetry={() => setNonce((value) => value + 1)} />
      )}
      {data && !data.error && data.info && (
        <>
          <PanelSection title="Providers and configuration" meta="GET /info">
            <ProvidersView info={data.info} chat={data.chat} />
          </PanelSection>
          <PanelSection title="Prometheus metrics" meta="GET /metrics">
            <MetricsExplorer text={data.metrics || ""} />
          </PanelSection>
        </>
      )}
    </div>
  );
}
