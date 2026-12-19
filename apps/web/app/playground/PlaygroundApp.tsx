"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import {
  ApiError,
  deleteSessionRequest,
  getChatInfo,
  getControlStatus,
  resetCluster,
  traceOf,
} from "./api";
import { settledClusterLeader, shortId, summarizeClusterStatus, wait } from "./format";
import {
  createSessionWithRetry,
  runChatIntent,
  runLabIntent,
  type LabContext,
} from "./lab-actions";
import {
  COMPARE_PROMPT,
  EXPLORE_PROMPTS,
  TEACH_PROMPT,
} from "./prompt-catalog";
import { describeIntent, intentLabel, routePrompt } from "./prompt-router";
import type {
  ChatInfo,
  ChatItem,
  ContextSnapshot,
  ControlStatus,
  GraphScope,
  InspectorTab,
  LabResult,
  PathEdge,
  Tone,
} from "./types";
import { BrandMark } from "../../components/brand";
import { ChatMessage } from "./components/ChatMessage";
import { GuidePanel } from "./components/GuidePanel";
import { Icon } from "./components/icons";
import { Inspector } from "./components/Inspector";
import { PromptLibrary } from "./components/PromptLibrary";

function messageOf(error: unknown): string {
  return error instanceof Error ? error.message : String(error);
}

function buildWelcome(sessionId: string): ChatItem {
  return {
    id: crypto.randomUUID(),
    role: "assistant",
    createdAt: Date.now(),
    intent: "welcome",
    tone: "green",
    title: "Your session is live",
    body: `Session ${shortId(sessionId, 8)} is running on the local 3-node Raft cluster. Follow the guided steps, or ask anything below.`,
    suggestions: [
      { label: "Teach a fact", prompt: TEACH_PROMPT },
      { label: "Compare memory on and off", prompt: COMPARE_PROMPT },
    ],
  };
}

function buildErrorItem(title: string, text: string, intent?: string, trace?: ChatItem["trace"]): ChatItem {
  return {
    id: crypto.randomUUID(),
    role: "assistant",
    createdAt: Date.now(),
    error: true,
    tone: "red",
    title,
    text,
    intent,
    trace,
  };
}

function resultCard(result: LabResult): ChatItem {
  return {
    id: crypto.randomUUID(),
    role: "assistant",
    createdAt: Date.now(),
    intent: result.intent,
    tone: result.tone || "neutral",
    title: result.title,
    body: result.body,
    data: result.data,
    trace: result.trace,
  };
}

export function PlaygroundApp() {
  const [controlStatus, setControlStatus] = useState<ControlStatus | null>(null);
  const [statusError, setStatusError] = useState<string | null>(null);
  const [chatInfo, setChatInfo] = useState<ChatInfo | null>(null);

  const [sessionId, setSessionId] = useState<string | null>(null);
  const [items, setItems] = useState<ChatItem[]>([]);
  const [busy, setBusy] = useState(false);
  const [sessionBusy, setSessionBusy] = useState(false);
  const [booting, setBooting] = useState(true);
  const [bootError, setBootError] = useState<string | null>(null);

  const [activeTab, setActiveTab] = useState<InspectorTab>("context");
  const [mobilePane, setMobilePane] = useState<"guide" | "chat">("chat");
  const [inspectorOpen, setInspectorOpen] = useState(false);
  const [graphScope, setGraphScope] = useState<GraphScope>("session");
  const [graphSelected, setGraphSelected] = useState<string | null>(null);
  const [graphPath, setGraphPath] = useState<PathEdge[]>([]);
  const [graphNonce, setGraphNonce] = useState(0);
  const [contextSnapshot, setContextSnapshot] = useState<ContextSnapshot | null>(null);
  const [refreshKey, setRefreshKey] = useState(0);

  const [deleteArmed, setDeleteArmed] = useState(false);
  const [libraryOpen, setLibraryOpen] = useState(false);
  const [sessionCopied, setSessionCopied] = useState(false);
  const [draft, setDraft] = useState("");

  const sessionIdRef = useRef<string | null>(null);
  const lastDecisionIdRef = useRef<string | null>(null);
  const busyRef = useRef(false);
  const sessionBusyRef = useRef(false);
  const bootedRef = useRef(false);
  const threadScrollRef = useRef<HTMLDivElement | null>(null);
  const composerRef = useRef<HTMLTextAreaElement | null>(null);
  const closeBtnRef = useRef<HTMLButtonElement | null>(null);
  const previousFocusRef = useRef<HTMLElement | null>(null);
  const copyTimerRef = useRef<number | null>(null);

  const refreshControl = useCallback(async (): Promise<ControlStatus> => {
    try {
      const status = await getControlStatus();
      setControlStatus(status);
      setStatusError(null);
      return status;
    } catch (error) {
      setStatusError(messageOf(error));
      throw error;
    }
  }, []);

  const refreshForPanel = useCallback(async (): Promise<void> => {
    await refreshControl();
  }, [refreshControl]);

  const bumpInspector = useCallback(() => {
    setRefreshKey((value) => value + 1);
  }, []);

  // Status polling.
  useEffect(() => {
    const tick = () => {
      void refreshControl().catch(() => undefined);
    };
    tick();
    const interval = window.setInterval(tick, 2500);
    return () => window.clearInterval(interval);
  }, [refreshControl]);

  // Chat provider availability.
  useEffect(() => {
    let cancelled = false;
    const tick = () => {
      void getChatInfo()
        .then((info) => {
          if (!cancelled) setChatInfo(info);
        })
        .catch(() => undefined);
    };
    tick();
    const interval = window.setInterval(tick, 30000);
    return () => {
      cancelled = true;
      window.clearInterval(interval);
    };
  }, []);

  // Initial session creation, retrying until the cluster has a leader.
  useEffect(() => {
    if (bootedRef.current) return;
    bootedRef.current = true;
    void (async () => {
      try {
        const id = await createSessionWithRetry(40, 500);
        lastDecisionIdRef.current = null;
        sessionIdRef.current = id;
        setSessionId(id);
        setItems([buildWelcome(id)]);
        setBootError(null);
        setBooting(false);
        setRefreshKey((value) => value + 1);
      } catch (error) {
        setBootError(messageOf(error));
        setBooting(false);
      }
    })();
  }, []);

  // Auto-disarm the two-step delete button.
  useEffect(() => {
    if (!deleteArmed) return;
    const timer = window.setTimeout(() => setDeleteArmed(false), 4500);
    return () => window.clearTimeout(timer);
  }, [deleteArmed]);

  // Clear the copy confirmation timer on unmount.
  useEffect(
    () => () => {
      if (copyTimerRef.current) window.clearTimeout(copyTimerRef.current);
    },
    [],
  );

  // Toggle the prompt library from anywhere with Cmd/Ctrl+K.
  useEffect(() => {
    function onKeyDown(event: KeyboardEvent) {
      if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === "k") {
        event.preventDefault();
        setLibraryOpen((open) => !open);
      }
    }
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, []);

  // Inspector drawer focus handling and Escape to close.
  useEffect(() => {
    if (!inspectorOpen) return;
    previousFocusRef.current =
      document.activeElement instanceof HTMLElement ? document.activeElement : null;
    closeBtnRef.current?.focus();
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") setInspectorOpen(false);
    };
    window.addEventListener("keydown", onKeyDown);
    return () => {
      window.removeEventListener("keydown", onKeyDown);
      const previous = previousFocusRef.current;
      if (previous && document.contains(previous)) previous.focus();
    };
  }, [inspectorOpen]);

  // Keep the newest chat content in view.
  useEffect(() => {
    const element = threadScrollRef.current;
    if (element) element.scrollTop = element.scrollHeight;
  }, [items]);

  // Grow the composer textarea with its content up to a cap.
  useEffect(() => {
    const element = composerRef.current;
    if (!element) return;
    element.style.height = "auto";
    element.style.height = `${Math.min(element.scrollHeight, 168)}px`;
  }, [draft]);

  function resetSessionUi(nextId: string, welcome: boolean, extra?: ChatItem) {
    lastDecisionIdRef.current = null;
    sessionIdRef.current = nextId;
    setSessionId(nextId);
    setContextSnapshot(null);
    setGraphScope("session");
    setGraphSelected(null);
    setGraphPath([]);
    setGraphNonce((value) => value + 1);
    setActiveTab("context");
    setDeleteArmed(false);
    setMobilePane("chat");
    setInspectorOpen(false);
    setItems(welcome ? (extra ? [buildWelcome(nextId), extra] : [buildWelcome(nextId)]) : extra ? [extra] : []);
    setRefreshKey((value) => value + 1);
  }

  async function copySessionId(id: string) {
    let copied = false;
    try {
      await navigator.clipboard.writeText(id);
      copied = true;
    } catch {
      const area = document.createElement("textarea");
      area.value = id;
      area.setAttribute("readonly", "");
      area.style.position = "fixed";
      area.style.opacity = "0";
      document.body.appendChild(area);
      area.select();
      try {
        copied = document.execCommand("copy");
      } catch {
        copied = false;
      }
      area.remove();
    }
    if (!copied) return;
    setSessionCopied(true);
    if (copyTimerRef.current) window.clearTimeout(copyTimerRef.current);
    copyTimerRef.current = window.setTimeout(() => setSessionCopied(false), 1600);
  }

  async function retryBoot() {
    if (busyRef.current || sessionBusyRef.current) return;
    sessionBusyRef.current = true;
    setSessionBusy(true);
    setBootError(null);
    setBooting(true);
    try {
      const id = await createSessionWithRetry(40, 500);
      setBootError(null);
      resetSessionUi(id, true);
    } catch (error) {
      setBootError(messageOf(error));
    } finally {
      sessionBusyRef.current = false;
      setSessionBusy(false);
      setBooting(false);
    }
  }

  async function handleNewSession() {
    if (busyRef.current || sessionBusyRef.current) return;
    sessionBusyRef.current = true;
    setSessionBusy(true);
    setBootError(null);
    setDeleteArmed(false);
    try {
      const id = await createSessionWithRetry();
      setBootError(null);
      resetSessionUi(id, true);
      setBooting(false);
    } catch (error) {
      const message = messageOf(error);
      if (sessionIdRef.current) {
        setItems((prev) => [...prev, buildErrorItem("Could not create a new session", message, "newSession")]);
      } else {
        setBootError(message);
      }
    } finally {
      sessionBusyRef.current = false;
      setSessionBusy(false);
    }
  }

  async function confirmDeleteSession() {
    const current = sessionIdRef.current;
    if (!current || busyRef.current || sessionBusyRef.current) return;
    sessionBusyRef.current = true;
    setSessionBusy(true);
    setDeleteArmed(false);
    try {
      await deleteSessionRequest(current);
    } catch (error) {
      sessionBusyRef.current = false;
      setSessionBusy(false);
      setItems((prev) => [
        ...prev,
        buildErrorItem("Could not delete the session", messageOf(error), "deleteSession"),
      ]);
      return;
    }
    try {
      const id = await createSessionWithRetry(40, 500);
      resetSessionUi(id, true, resultCard({
        intent: "deleteSession",
        tone: "green",
        title: "Session deleted",
        data: { kind: "session", action: "deleted", sessionId: id },
      }));
      void refreshControl().catch(() => undefined);
    } catch (error) {
      sessionIdRef.current = null;
      setSessionId(null);
      setItems([]);
      setBootError(`The session was deleted, but a fresh one could not be created: ${messageOf(error)}`);
    } finally {
      sessionBusyRef.current = false;
      setSessionBusy(false);
    }
  }

  async function executePrompt(raw: string) {
    const text = raw.trim();
    const currentSessionId = sessionIdRef.current;
    if (!text || !currentSessionId) return;
    if (busyRef.current || sessionBusyRef.current) return;

    const intent = routePrompt(text);
    busyRef.current = true;
    setBusy(true);
    setDeleteArmed(false);

    const pendingId = crypto.randomUUID();
    const userId = crypto.randomUUID();
    setItems((prev) => [
      ...prev,
      { id: userId, role: "user", createdAt: Date.now(), text },
      {
        id: pendingId,
        role: "assistant",
        createdAt: Date.now(),
        pending: true,
        intent: describeIntent(intent),
        stage: "Routing your prompt to real Substrate requests",
      },
    ]);

    function patchPending(patch: Partial<ChatItem>) {
      setItems((prev) => prev.map((item) => (item.id === pendingId ? { ...item, ...patch } : item)));
    }

    const finishWithResult = (result: LabResult) => {
      patchPending({
        pending: false,
        stage: undefined,
        intent: result.intent,
        tone: result.tone || "neutral",
        title: result.title,
        body: result.body,
        data: result.data,
        trace: result.trace,
        text: undefined,
      });
      setRefreshKey((value) => value + 1);
      if (result.data?.kind === "cluster") setControlStatus(result.data.status);
      void refreshControl().catch(() => undefined);
    };

    try {
      if (intent.type === "newSession") {
        patchPending({ stage: "Creating a new session on the Raft leader" });
        const id = await createSessionWithRetry();
        resetSessionUi(id, true, resultCard({
          intent: "newSession",
          tone: "green",
          title: "New session started",
          data: { kind: "session", action: "new", sessionId: id },
        }));
        void refreshControl().catch(() => undefined);
        return;
      }

      if (intent.type === "deleteSession") {
        patchPending({ stage: "Deleting this session through Raft" });
        await deleteSessionRequest(currentSessionId);
        patchPending({ stage: "Creating a fresh session on the Raft leader" });
        try {
          const id = await createSessionWithRetry(40, 500);
          resetSessionUi(id, true, resultCard({
            intent: "deleteSession",
            tone: "green",
            title: "Session deleted",
            data: { kind: "session", action: "deleted", sessionId: id },
          }));
          void refreshControl().catch(() => undefined);
        } catch (error) {
          sessionIdRef.current = null;
          setSessionId(null);
          setItems([]);
          setBootError(`The session was deleted, but a fresh one could not be created: ${messageOf(error)}`);
        }
        return;
      }

      if (intent.type === "resetCluster") {
        patchPending({ stage: "Resetting the 3-node cluster and wiping Raft state" });
        await resetCluster();
        patchPending({ stage: "Waiting for the cluster to elect a fresh leader" });
        let status: ControlStatus | null = null;
        let stableLeaderId: number | null = null;
        let stableTerm: number | null = null;
        const deadline = Date.now() + 20000;
        for (;;) {
          try {
            status = await refreshControl();
          } catch {
            status = null;
          }
          const leader = status ? settledClusterLeader(status) : null;
          if (leader?.cluster) {
            if (stableLeaderId === leader.id && stableTerm === leader.cluster.term) break;
            stableLeaderId = leader.id;
            stableTerm = leader.cluster.term;
          } else {
            stableLeaderId = null;
            stableTerm = null;
          }
          if (Date.now() >= deadline) break;
          await wait(450);
        }
        patchPending({ stage: "Creating a fresh session" });
        const id = await createSessionWithRetry(40, 500);
        const summary = status ? summarizeClusterStatus(status) : null;
        const settled = Boolean(status && settledClusterLeader(status));
        resetSessionUi(id, true, resultCard({
          intent: "resetCluster",
          tone: settled && summary ? summary.tone : summary?.tone === "red" ? "amber" : summary?.tone || "amber",
          title: "Cluster reset complete",
          body:
            settled && summary
              ? summary.headline
              : summary
                ? `The reset finished, but the cluster has not settled yet. ${summary.headline}`
                : "The reset was accepted. The nodes are coming back online and the fresh session is ready.",
          data: { kind: "session", action: "reset", sessionId: id },
        }));
        void refreshControl().catch(() => undefined);
        return;
      }

      const ctx: LabContext = {
        sessionId: currentSessionId,
        stage: (stageText) => patchPending({ stage: stageText }),
        refreshStatus: async () => {
          return await refreshControl();
        },
        setContextSnapshot: (snapshot) => setContextSnapshot(snapshot),
        showGraph: (focus) => {
          setGraphScope(focus.scope);
          setGraphSelected(focus.selected ?? null);
          setGraphPath(focus.path || []);
          setGraphNonce(focus.nonce);
        },
        showTab: (tab) => setActiveTab(tab),
        getLastDecisionId: () => lastDecisionIdRef.current,
        setLastDecisionId: (id) => {
          lastDecisionIdRef.current = id;
        },
      };

      const result =
        intent.type === "chat"
          ? await runChatIntent(intent, ctx)
          : await runLabIntent(intent, ctx);
      finishWithResult(result);
    } catch (error) {
      const message = messageOf(error);
      const trace = error instanceof ApiError && error.envelope ? traceOf(error.envelope) : undefined;
      patchPending({
        pending: false,
        stage: undefined,
        error: true,
        tone: "red",
        title: `${intentLabel(intent)} failed`,
        text: message,
        trace,
      });
      void refreshControl().catch(() => undefined);
    } finally {
      busyRef.current = false;
      setBusy(false);
    }
  }

  function runPrompt(prompt: string) {
    setMobilePane("chat");
    setLibraryOpen(false);
    setInspectorOpen(false);
    void executePrompt(prompt);
  }

  function submitDraft() {
    const text = draft.trim();
    if (!text || busy || sessionBusy || !sessionId) return;
    setDraft("");
    setMobilePane("chat");
    void executePrompt(text);
  }

  const closeLibrary = useCallback(() => setLibraryOpen(false), []);

  const handlePickPrompt = useCallback((prompt: string) => {
    setDraft(prompt);
    setLibraryOpen(false);
    setMobilePane("chat");
    window.setTimeout(() => composerRef.current?.focus(), 0);
  }, []);

  const handleScopeChange = useCallback((scope: GraphScope) => {
    setGraphScope(scope);
    setGraphSelected(null);
    setGraphPath([]);
    setGraphNonce((value) => value + 1);
  }, []);

  const handleSelectChange = useCallback((name: string | null) => {
    setGraphSelected(name);
  }, []);

  const handlePathChange = useCallback((path: PathEdge[]) => {
    setGraphPath(path);
  }, []);

  const handleTabChange = useCallback((tab: InspectorTab) => {
    setActiveTab(tab);
  }, []);

  const clusterSummary = controlStatus ? summarizeClusterStatus(controlStatus) : null;
  const clusterTone: Tone = controlStatus
    ? statusError
      ? "amber"
      : clusterSummary
        ? clusterSummary.tone
        : "neutral"
    : statusError
      ? "red"
      : "neutral";
  const onlineCount = controlStatus ? controlStatus.nodes.filter((node) => node.online).length : 0;
  const totalNodes = controlStatus?.nodes.length ?? 0;
  const clusterLabel = controlStatus
    ? statusError
      ? "Status stale"
      : `${onlineCount}/${totalNodes} nodes`
    : statusError
      ? "Unreachable"
      : "Connecting";

  const showBootGate = !sessionId;
  const composerDisabled = !sessionId || booting || busy || sessionBusy;

  return (
    <div className="pg">
      <header className="pg-appbar">
        <div className="pg-appbar-brand">
          <span className="pg-appbar-mark" aria-hidden="true">
            <BrandMark size={20} />
          </span>
          <span className="pg-appbar-name">Substrate</span>
          <span className="pg-appbar-sep" aria-hidden="true">
            /
          </span>
          <span className="pg-appbar-page">Playground</span>
        </div>

        <div className="pg-appbar-context">
          <button
            type="button"
            className={`pg-cluster-pill pg-tone-${clusterTone}`}
            onClick={() => {
              setActiveTab("cluster");
              setInspectorOpen(true);
            }}
            title="Open the Cluster tab in the inspector"
          >
            <span className={`pg-status-dot pg-tone-${clusterTone}`} />
            {clusterLabel}
          </button>
          {sessionId && (
            <button
              type="button"
              className="pg-session-chip"
              onClick={() => {
                void copySessionId(sessionId);
              }}
              title={sessionCopied ? "Session id copied" : `Copy session id ${sessionId}`}
            >
              <span className="pg-session-dot" aria-hidden="true" />
              <span className="pg-session-chip-label">Session</span>
              <span className="pg-session-chip-id mono">{shortId(sessionId, 8)}</span>
              <Icon name={sessionCopied ? "check" : "copy"} size={12} />
            </button>
          )}
        </div>

        <div className="pg-appbar-actions">
          <button
            type="button"
            className="pg-btn pg-btn-ghost pg-appbar-prompts"
            onClick={() => setLibraryOpen(true)}
            disabled={booting}
          >
            <Icon name="book" size={15} />
            Prompts
            <kbd className="pg-kbd">Ctrl K</kbd>
          </button>
          <button
            type="button"
            className="pg-btn pg-btn-primary"
            onClick={() => setInspectorOpen(true)}
            disabled={booting}
          >
            <Icon name="panel" size={15} />
            Inspect
          </button>
        </div>
      </header>

      <div className="pg-mobile-tabs" role="tablist" aria-label="Workspace view">
        <button
          type="button"
          role="tab"
          aria-selected={mobilePane === "guide"}
          className={mobilePane === "guide" ? "is-active" : ""}
          onClick={() => setMobilePane("guide")}
        >
          <Icon name="book" size={15} />
          Guide
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={mobilePane === "chat"}
          className={mobilePane === "chat" ? "is-active" : ""}
          onClick={() => setMobilePane("chat")}
        >
          <Icon name="chat" size={15} />
          Chat
        </button>
      </div>

      <div className={`pg-shell pg-pane-${mobilePane}`}>
        <aside className="pg-guide-pane" aria-label="Guided tour">
          <GuidePanel
            sessionId={sessionId}
            items={items}
            controlStatus={controlStatus}
            statusError={statusError}
            chatInfo={chatInfo}
            busy={busy}
            sessionBusy={sessionBusy}
            deleteArmed={deleteArmed}
            onPrompt={runPrompt}
            onNewSession={() => {
              void handleNewSession();
            }}
            onArmDelete={() => setDeleteArmed(true)}
            onCancelDelete={() => setDeleteArmed(false)}
            onConfirmDelete={() => {
              void confirmDeleteSession();
            }}
          />
        </aside>

        <section className="pg-chat-pane" aria-label="Prompt chat">
          <div className="pg-thread-scroll" ref={threadScrollRef}>
            <div className="pg-thread">
              {showBootGate ? (
                <div className="pg-boot">
                  {booting && (
                    <>
                      <span className="pg-spinner" aria-hidden="true" />
                      <div className="pg-boot-title">Waiting for a Raft leader</div>
                      <p className="pg-boot-text">
                        The playground is creating a session on your local 3-node cluster. This retries automatically
                        until a majority of nodes has elected a leader.
                      </p>
                    </>
                  )}
                  {!booting && bootError && (
                    <>
                      <span className="pg-boot-icon pg-tone-red" aria-hidden="true">
                        <Icon name="alert" size={16} />
                      </span>
                      <div className="pg-boot-title">Could not start a session</div>
                      <p className="pg-boot-text">{bootError}</p>
                      <button
                        type="button"
                        className="pg-btn pg-btn-primary"
                        onClick={() => {
                          void retryBoot();
                        }}
                        disabled={sessionBusy}
                      >
                        {sessionBusy ? "Retrying..." : "Retry connection"}
                      </button>
                    </>
                  )}
                </div>
              ) : items.length === 0 ? (
                <div className="pg-empty">
                  <div className="pg-empty-title">What would you like to try?</div>
                  <p className="pg-empty-text">
                    Ask in plain language. Substrate routes your prompt to real API calls, stores and recalls memory,
                    and shows the result below.
                  </p>
                  <div className="pg-suggestion-grid">
                    {EXPLORE_PROMPTS.slice(0, 3).map((item) => (
                      <button
                        key={item.prompt}
                        type="button"
                        className="pg-suggestion-btn"
                        disabled={busy}
                        onClick={() => runPrompt(item.prompt)}
                        title={item.prompt}
                      >
                        <span className="pg-suggestion-label">{item.label}</span>
                        <span className="pg-suggestion-text">{item.prompt}</span>
                      </button>
                    ))}
                  </div>
                </div>
              ) : (
                items.map((item) => (
                  <ChatMessage key={item.id} item={item} onPrompt={runPrompt} busy={busy || sessionBusy} />
                ))
              )}
            </div>
          </div>

          <div className="pg-composer-dock">
            <div className="pg-composer-inner">
              <form
                className="pg-composer"
                onSubmit={(event) => {
                  event.preventDefault();
                  submitDraft();
                }}
              >
                <textarea
                  ref={composerRef}
                  className="pg-composer-input"
                  value={draft}
                  onChange={(event) => setDraft(event.target.value)}
                  onKeyDown={(event) => {
                    if (event.key === "Enter" && !event.shiftKey) {
                      event.preventDefault();
                      submitDraft();
                    }
                  }}
                  placeholder={
                    sessionId ? "Ask anything about this session..." : "Waiting for a session..."
                  }
                  rows={1}
                  disabled={composerDisabled}
                  aria-label="Prompt"
                />
                <button
                  type="submit"
                  className="pg-send"
                  disabled={!draft.trim() || composerDisabled}
                  aria-label="Send prompt"
                  title={busy ? "A prompt is already running" : "Send prompt"}
                >
                  <Icon name={busy ? "stop" : "send"} size={18} />
                </button>
              </form>
              <div className="pg-composer-meta">
                <span className="pg-composer-hint">Enter sends. Shift+Enter adds a line.</span>
                <button type="button" className="pg-link-btn" onClick={() => setLibraryOpen(true)}>
                  Browse all prompts
                </button>
                <span className="pg-composer-model">
                  <span
                    className={`pg-model-dot ${
                      chatInfo?.ready ? "pg-tone-green" : chatInfo ? "pg-tone-amber" : "pg-tone-neutral"
                    }`}
                    aria-hidden="true"
                  />
                  {busy
                    ? "Running real requests against your cluster"
                    : chatInfo?.ready
                      ? `${chatInfo.provider} / ${chatInfo.model}`
                      : chatInfo
                        ? "Chat provider not configured in apps/api/.env"
                        : "Checking chat provider"}
                </span>
              </div>
            </div>
          </div>
        </section>
      </div>

      {inspectorOpen && (
        <div className="pg-drawer-layer">
          <button
            type="button"
            className="pg-drawer-scrim"
            aria-label="Close inspector"
            tabIndex={-1}
            onClick={() => setInspectorOpen(false)}
          />
          <aside
            className="pg-drawer-panel"
            role="dialog"
            aria-modal="true"
            aria-label="Inspector"
          >
            <div className="pg-drawer-bar">
              <div className="pg-drawer-bar-title">Inspector</div>
              <div className="pg-drawer-bar-right">
                {sessionId && (
                  <span className="pg-drawer-session mono">
                    <span className="pg-session-dot" aria-hidden="true" />
                    Session {shortId(sessionId, 8)}
                  </span>
                )}
                <button
                  ref={closeBtnRef}
                  type="button"
                  className="pg-icon-btn"
                  onClick={() => setInspectorOpen(false)}
                  aria-label="Close inspector"
                >
                  <Icon name="close" size={17} />
                </button>
              </div>
            </div>
            <div className="pg-drawer-content">
              <Inspector
                sessionId={sessionId}
                activeTab={activeTab}
                onTabChange={handleTabChange}
                refreshKey={refreshKey}
                contextSnapshot={contextSnapshot}
                controlStatus={controlStatus}
                statusError={statusError}
                onControlRefresh={refreshForPanel}
                onDataChanged={bumpInspector}
                onPrompt={runPrompt}
                busy={busy || sessionBusy}
                graphScope={graphScope}
                onGraphScopeChange={handleScopeChange}
                graphSelected={graphSelected}
                onGraphSelectedChange={handleSelectChange}
                graphPath={graphPath}
                onGraphPathChange={handlePathChange}
                graphNonce={graphNonce}
              />
            </div>
          </aside>
        </div>
      )}

      {libraryOpen && <PromptLibrary onClose={closeLibrary} onPick={handlePickPrompt} />}
    </div>
  );
}

export default PlaygroundApp;
