"use client";

import type { ChatItem, Tone } from "../types";
import { formatClock } from "../format";
import { ChatDataView } from "./ChatDataView";
import { TraceLine, toneClass } from "./DataViews";
import { ResultSummary } from "./ResultSummary";
import { Icon, type IconName } from "./icons";

function toneIcon(tone: Tone | undefined): IconName {
  switch (tone) {
    case "green":
      return "check";
    case "amber":
      return "alert";
    case "red":
      return "alert";
    case "blue":
      return "layers";
    case "violet":
      return "graph";
    default:
      return "info";
  }
}

function TraceDetails({ trace }: { trace: NonNullable<ChatItem["trace"]> }) {
  return (
    <details className="pg-details pg-trace-details">
      <summary>
        <Icon name="server" size={13} />
        Request trace
      </summary>
      <div className="pg-details-body">
        <TraceLine trace={trace} />
      </div>
    </details>
  );
}

export function ChatMessage({
  item,
  onPrompt,
  busy,
}: {
  item: ChatItem;
  onPrompt?: (prompt: string) => void;
  busy?: boolean;
}) {
  if (item.role === "user") {
    return (
      <div className="pg-turn pg-turn-user">
        <div className="pg-user-msg">
          <div className="pg-user-text">{item.text}</div>
        </div>
        <div className="pg-turn-time">{formatClock(item.createdAt)}</div>
      </div>
    );
  }

  if (item.pending) {
    return (
      <div className="pg-turn pg-turn-assistant">
        <div className="pg-pending" role="status" aria-live="polite">
          <span className="pg-spinner" aria-hidden="true" />
          <div className="pg-pending-copy">
            <div className="pg-pending-head">
              <span className="pg-pending-label">Running real Substrate requests</span>
              {item.intent && <span className="pg-pending-intent mono">{item.intent}</span>}
            </div>
            <div className="pg-pending-stage">{item.stage || "Working"}</div>
          </div>
        </div>
      </div>
    );
  }

  if (item.error) {
    return (
      <div className="pg-turn pg-turn-assistant">
        <div className="pg-result pg-result-error" role="alert">
          <div className="pg-result-head">
            <span className="pg-result-icon pg-tone-red">
              <Icon name="alert" size={15} />
            </span>
            <span className="pg-result-title">{item.title || "Request failed"}</span>
            <span className="pg-turn-time">{formatClock(item.createdAt)}</span>
          </div>
          <div className="pg-error-text">{item.text}</div>
          {item.trace && <TraceDetails trace={item.trace} />}
        </div>
      </div>
    );
  }

  const tone = item.tone || "neutral";

  if (item.intent === "welcome") {
    return (
      <div className="pg-turn pg-turn-assistant">
        <section className="pg-welcome">
          <div className="pg-welcome-eyebrow">
            <span className="pg-welcome-mark" aria-hidden="true">
              <Icon name="check" size={11} />
            </span>
            Connected
          </div>
          <h2 className="pg-welcome-title">{item.title || "Your session is live"}</h2>
          {item.body && <p className="pg-welcome-body">{item.body}</p>}
          {item.suggestions && item.suggestions.length > 0 && (
            <div className="pg-welcome-starters">
              {item.suggestions.map((suggestion) => (
                <button
                  key={suggestion.prompt}
                  type="button"
                  className="pg-starter"
                  disabled={busy || !onPrompt}
                  onClick={() => onPrompt?.(suggestion.prompt)}
                  title={suggestion.prompt}
                >
                  <span className="pg-starter-copy">
                    <span className="pg-starter-label">{suggestion.label}</span>
                    <span className="pg-starter-text">{suggestion.prompt}</span>
                  </span>
                  <Icon name="arrow-right" size={15} />
                </button>
              ))}
            </div>
          )}
          {item.trace && <TraceDetails trace={item.trace} />}
        </section>
      </div>
    );
  }

  const data = item.data;

  return (
    <div className="pg-turn pg-turn-assistant">
      <article className={`pg-result ${toneClass(tone)}`}>
        <div className="pg-result-head">
          <span className={`pg-result-icon ${toneClass(tone)}`}>
            <Icon name={toneIcon(tone)} size={15} />
          </span>
          <span className="pg-result-title">{item.title || "Result"}</span>
          {item.intent && <span className="pg-result-intent">{item.intent}</span>}
          <span className="pg-turn-time">{formatClock(item.createdAt)}</span>
        </div>

        {item.body && <p className="pg-result-body">{item.body}</p>}

        {data && <ResultSummary data={data} />}

        {data && <ChatDataView data={data} onPrompt={onPrompt} />}

        {item.suggestions && item.suggestions.length > 0 && (
          <div className="pg-suggestions">
            <div className="pg-suggestions-label">Try one of these next</div>
            <div className="pg-suggestion-grid">
              {item.suggestions.map((suggestion) => (
                <button
                  key={suggestion.prompt}
                  type="button"
                  className="pg-suggestion-btn"
                  disabled={busy || !onPrompt}
                  onClick={() => onPrompt?.(suggestion.prompt)}
                  title={suggestion.prompt}
                >
                  <span className="pg-suggestion-label">{suggestion.label}</span>
                  <span className="pg-suggestion-text">{suggestion.prompt}</span>
                </button>
              ))}
            </div>
          </div>
        )}

        {item.trace && <TraceDetails trace={item.trace} />}
      </article>
    </div>
  );
}
