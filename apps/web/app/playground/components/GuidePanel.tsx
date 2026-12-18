"use client";

import { shortId, summarizeClusterStatus } from "../format";
import {
  COMPARE_PROMPT,
  TEACH_PROMPT,
} from "../prompt-catalog";
import type { ChatData, ChatInfo, ChatItem, ControlStatus, Tone } from "../types";
import { Icon, type IconName } from "./icons";

type Mission = {
  id: string;
  title: string;
  blurb: string;
  prompt: string;
  icon: IconName;
  done: (data: ChatData) => boolean;
};

const MISSIONS: Mission[] = [
  {
    id: "teach",
    title: "Teach a fact",
    blurb: "Store a detail as real memory.",
    prompt: TEACH_PROMPT,
    icon: "sparkles",
    done: (data) =>
      data.kind === "fact" ||
      (data.kind === "chat" && (data.memoryStored || data.replyStored)),
  },
  {
    id: "compare",
    title: "Compare on vs off",
    blurb: "Ask with memory and without it.",
    prompt: COMPARE_PROMPT,
    icon: "chat",
    done: (data) => data.kind === "chat" && data.compare,
  },
  {
    id: "context",
    title: "See the context",
    blurb: "See the exact model prompt.",
    prompt: "Assemble context",
    icon: "layers",
    done: (data) => data.kind === "context",
  },
  {
    id: "graph",
    title: "Explore the graph",
    blurb: "Browse entities and links.",
    prompt: "Show the knowledge graph",
    icon: "graph",
    done: (data) =>
      data.kind === "graph" || data.kind === "entity" || data.kind === "path",
  },
  {
    id: "learning",
    title: "Close the learning loop",
    blurb: "Reweight with feedback.",
    prompt: "Give positive feedback 6 times on the renewal code memory",
    icon: "brain",
    done: (data) =>
      data.kind === "feedback" ||
      data.kind === "outcome" ||
      data.kind === "reliability",
  },
  {
    id: "cluster",
    title: "Prove it on the cluster",
    blurb: "Check the live Raft cluster.",
    prompt: "Show cluster status",
    icon: "server",
    done: (data) =>
      data.kind === "cluster" ||
      data.kind === "replication" ||
      data.kind === "logs",
  },
];

function hasData(items: ChatItem[], check: (data: ChatData) => boolean): boolean {
  return items.some((item) => item.data !== undefined && check(item.data));
}

function clusterTone(controlStatus: ControlStatus | null, statusError: string | null): Tone {
  if (!controlStatus) return statusError ? "red" : "neutral";
  return summarizeClusterStatus(controlStatus).tone;
}

function modelName(chatInfo: ChatInfo | null): string {
  if (!chatInfo) return "Checking";
  if (!chatInfo.ready) return "Not configured";
  return chatInfo.model || chatInfo.provider || "Ready";
}

export function GuidePanel({
  sessionId,
  items,
  controlStatus,
  statusError,
  chatInfo,
  busy,
  sessionBusy,
  deleteArmed,
  onPrompt,
  onNewSession,
  onArmDelete,
  onCancelDelete,
  onConfirmDelete,
}: {
  sessionId: string | null;
  items: ChatItem[];
  controlStatus: ControlStatus | null;
  statusError: string | null;
  chatInfo: ChatInfo | null;
  busy: boolean;
  sessionBusy: boolean;
  deleteArmed: boolean;
  onPrompt: (prompt: string) => void;
  onNewSession: () => void;
  onArmDelete: () => void;
  onCancelDelete: () => void;
  onConfirmDelete: () => void;
}) {
  const statuses = MISSIONS.map((mission) => hasData(items, mission.done));
  const doneCount = statuses.filter(Boolean).length;
  const nextIndex = statuses.findIndex((done) => !done);
  const complete = doneCount === MISSIONS.length;

  const onlineCount = controlStatus
    ? controlStatus.nodes.filter((node) => node.online).length
    : 0;
  const totalNodes = controlStatus?.nodes.length ?? 3;
  const summary = controlStatus ? summarizeClusterStatus(controlStatus) : null;
  const clusterLeader = summary?.leader ? `leader node ${summary.leader.id}` : "no leader yet";
  const tone = clusterTone(controlStatus, statusError);
  const embeddingModel = controlStatus?.providers?.embeddings.model || "Checking";
  const chatReady = Boolean(chatInfo?.ready);

  return (
    <div className="pg-rail">
      <div className="pg-rail-head">
        <div className="pg-rail-eyebrow">Guided tour</div>
        <h2 className="pg-rail-title">
          {complete ? "Tour complete" : "See Substrate work"}
        </h2>
        <p className="pg-rail-blurb">
          {complete
            ? "All six steps are done. Keep going with the prompt library."
            : "Six short steps on the live cluster."}
        </p>
        <div className="pg-rail-progress">
          <div
            className="pg-progress-track"
            role="progressbar"
            aria-valuemin={0}
            aria-valuemax={MISSIONS.length}
            aria-valuenow={doneCount}
            aria-valuetext={`${doneCount} of ${MISSIONS.length} steps done`}
            aria-label="Guided tour progress"
          >
            <span
              className="pg-progress-fill"
              style={{ width: `${Math.round((doneCount / MISSIONS.length) * 100)}%` }}
            />
          </div>
          <span className="pg-rail-progress-label">{doneCount} of {MISSIONS.length} done</span>
        </div>
      </div>

      <ol className="pg-rail-steps">
        {MISSIONS.map((mission, index) => {
          const done = statuses[index] === true;
          const isNext = index === nextIndex;
          return (
            <li
              key={mission.id}
              className={`pg-step${done ? " is-done" : ""}${isNext ? " is-next" : ""}`}
            >
              <button
                type="button"
                className="pg-step-btn"
                onClick={() => onPrompt(mission.prompt)}
                disabled={busy || sessionBusy || !sessionId}
                title={mission.prompt}
              >
                <span className="pg-step-marker" aria-hidden="true">
                  {done ? (
                    <Icon name="check" size={13} />
                  ) : (
                    <span className="pg-step-num">{String(index + 1).padStart(2, "0")}</span>
                  )}
                </span>
                <span className="pg-step-copy">
                  <span className="pg-step-title">{mission.title}</span>
                  <span className="pg-step-blurb">{mission.blurb}</span>
                </span>
                {isNext ? (
                  <span className="pg-step-go">
                    Start
                    <Icon name="arrow-right" size={13} />
                  </span>
                ) : (
                  <span className="pg-step-icon" aria-hidden="true">
                    <Icon name={mission.icon} size={14} />
                  </span>
                )}
              </button>
            </li>
          );
        })}
      </ol>

      <div className="pg-rail-foot">
        <div className="pg-rail-status">
          <div className="pg-rail-status-row">
            <span className={`pg-status-dot pg-tone-${tone}`} />
            <span className="pg-rail-status-label">Cluster</span>
            <span className="pg-rail-status-value">
              {controlStatus ? `${onlineCount}/${totalNodes} online, ${clusterLeader}` : "Connecting"}
            </span>
          </div>
          <div className="pg-rail-status-row">
            <span className={`pg-status-dot ${chatReady ? "pg-tone-green" : "pg-tone-amber"}`} />
            <span className="pg-rail-status-label">Chat</span>
            <span className="pg-rail-status-value" title={modelName(chatInfo)}>
              {modelName(chatInfo)}
            </span>
          </div>
          <div className="pg-rail-status-row">
            <span className="pg-status-dot pg-tone-blue" />
            <span className="pg-rail-status-label">Embeddings</span>
            <span className="pg-rail-status-value" title={embeddingModel}>
              {embeddingModel}
            </span>
          </div>
        </div>

        <div className="pg-rail-session">
          <div className="pg-rail-session-line">
            <span className="pg-rail-session-label">Session</span>
            <span className="pg-rail-session-id mono">
              {sessionId ? shortId(sessionId, 8) : "starting"}
            </span>
          </div>
          <div className="pg-rail-actions">
            <button
              type="button"
              className="pg-btn pg-btn-small"
              onClick={onNewSession}
              disabled={busy || sessionBusy}
            >
              <Icon name="plus" size={14} />
              {sessionBusy ? "Working..." : "New session"}
            </button>
            {deleteArmed ? (
              <>
                <button
                  type="button"
                  className="pg-btn pg-btn-small pg-btn-danger"
                  onClick={onConfirmDelete}
                  disabled={busy || sessionBusy}
                >
                  <Icon name="trash" size={14} />
                  Confirm
                </button>
                <button
                  type="button"
                  className="pg-btn pg-btn-small pg-btn-ghost"
                  onClick={onCancelDelete}
                >
                  Cancel
                </button>
              </>
            ) : (
              <button
                type="button"
                className="pg-btn pg-btn-small pg-btn-ghost"
                onClick={onArmDelete}
                disabled={!sessionId || busy || sessionBusy}
                title="Deletes the current session and starts a fresh one"
              >
                <Icon name="trash" size={14} />
                Delete
              </button>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
