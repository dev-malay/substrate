"use client";

import { useEffect, useRef, useState } from "react";
import type { CSSProperties } from "react";
import { BrandMark } from "./brand";
import { CheckIcon } from "./icons";

type Phase = "hold" | "query" | "recall" | "assemble" | "learn";
type CSSVars = CSSProperties & Record<`--${string}`, string | number>;

const PHASE_MS: Record<Phase, number> = {
  hold: 2600,
  query: 1700,
  recall: 2600,
  assemble: 3200,
  learn: 2800,
};

const NEXT_PHASE: Record<Phase, Phase> = {
  hold: "query",
  query: "recall",
  recall: "assemble",
  assemble: "learn",
  learn: "hold",
};

const STEPS = ["Query", "Recall", "Assemble", "Learn"] as const;
const TOTAL_TOKENS = 8000;
const USED_TOKENS = 4232;

const facts = [
  "Customer is on the Scale plan.",
  "All times are reported in UTC.",
];

const memories = [
  { text: "Refund window is 30 days from activation.", base: 0.94 },
  { text: "Escalate billing disputes to the finance desk.", base: 0.91 },
  { text: "Customer renewed on 12 March.", base: 0.89 },
  { text: "Billing contact is dana@acme.io.", base: 0.87 },
];

const recentTurns = [
  { role: "Dana", text: "I renewed on 12 March." },
  { role: "Agent", text: "Invoice #1042 is on the Scale plan." },
  { role: "Dana", text: "How long do they have to request a refund?" },
];

function PauseGlyph() {
  return (
    <svg
      width="8"
      height="8"
      viewBox="0 0 8 8"
      aria-hidden="true"
      focusable="false"
    >
      <rect x="1" y="1" width="2" height="6" rx="0.5" fill="currentColor" />
      <rect x="5" y="1" width="2" height="6" rx="0.5" fill="currentColor" />
    </svg>
  );
}

function PlayGlyph() {
  return (
    <svg
      width="8"
      height="8"
      viewBox="0 0 8 8"
      aria-hidden="true"
      focusable="false"
    >
      <path d="M2 1.2 6.8 4 2 6.8Z" fill="currentColor" />
    </svg>
  );
}

function SendGlyph() {
  return (
    <svg
      width="13"
      height="13"
      viewBox="0 0 16 16"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.6"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      focusable="false"
    >
      <path d="M8 12.5v-9" />
      <path d="m4 7 4-4 4 4" />
    </svg>
  );
}

export function HeroShowcase() {
  const rootRef = useRef<HTMLDivElement>(null);
  const usedRef = useRef(USED_TOKENS);
  const rafRef = useRef<number | null>(null);

  const [phase, setPhase] = useState<Phase>("hold");
  const [cycles, setCycles] = useState(0);
  const [paused, setPaused] = useState(false);
  const [reduced, setReduced] = useState(false);
  const [inView, setInView] = useState(true);
  const [pageVisible, setPageVisible] = useState(true);
  const [used, setUsed] = useState(USED_TOKENS);

  const running = !reduced && !paused && inView && pageVisible;
  const budgetActive =
    phase === "assemble" || phase === "learn" || phase === "hold";

  useEffect(() => {
    const query = window.matchMedia("(prefers-reduced-motion: reduce)");
    const sync = () => {
      setReduced(query.matches);
      if (query.matches) setPhase("hold");
    };
    sync();
    query.addEventListener("change", sync);
    return () => query.removeEventListener("change", sync);
  }, []);

  useEffect(() => {
    const root = rootRef.current;
    if (!root || typeof IntersectionObserver === "undefined") return;
    const observer = new IntersectionObserver(
      (entries) => setInView(entries.some((entry) => entry.isIntersecting)),
      { threshold: 0.12 },
    );
    observer.observe(root);
    return () => observer.disconnect();
  }, []);

  useEffect(() => {
    const sync = () => setPageVisible(!document.hidden);
    sync();
    document.addEventListener("visibilitychange", sync);
    return () => document.removeEventListener("visibilitychange", sync);
  }, []);

  useEffect(() => {
    if (reduced || !running) return;
    const timer = window.setTimeout(() => {
      if (phase === "assemble") setCycles((value) => value + 1);
      setPhase(NEXT_PHASE[phase]);
    }, PHASE_MS[phase]);
    return () => window.clearTimeout(timer);
  }, [phase, reduced, running]);

  useEffect(() => {
    const target = budgetActive ? USED_TOKENS : 0;
    if (reduced) {
      usedRef.current = target;
      setUsed(target);
      return;
    }
    if (!running) return;
    const from = usedRef.current;
    if (from === target) return;
    const duration = target === 0 ? 500 : 2300;
    const start = performance.now();
    const tick = (now: number) => {
      const progress = Math.min(1, (now - start) / duration);
      const eased = 1 - Math.pow(1 - progress, 3);
      const next = Math.round(from + (target - from) * eased);
      usedRef.current = next;
      setUsed(next);
      if (progress < 1) rafRef.current = requestAnimationFrame(tick);
    };
    rafRef.current = requestAnimationFrame(tick);
    return () => {
      if (rafRef.current !== null) cancelAnimationFrame(rafRef.current);
      rafRef.current = null;
    };
  }, [budgetActive, reduced, running]);

  const activeStep =
    phase === "query"
      ? 0
      : phase === "recall"
        ? 1
        : phase === "assemble"
          ? 2
          : phase === "learn"
            ? 3
            : -1;

  const stepState = (index: number) => {
    if (phase === "hold") return "done";
    if (index < activeStep) return "done";
    if (index === activeStep) return "active";
    return "todo";
  };

  const pendingLabel =
    phase === "query" ? "Reading the request" : "Recalling memory";

  const toggleLabel = reduced ? "Paused" : paused ? "Play" : "Pause";
  const toggleAria = reduced
    ? "Animation paused by reduced motion setting"
    : paused
      ? "Resume animation"
      : "Pause animation";

  const scores = memories.map((item) => {
    const value = 1 - (1 - item.base) * Math.pow(0.9, cycles);
    const previous =
      1 - (1 - item.base) * Math.pow(0.9, Math.max(0, cycles - 1));
    return { ...item, value, delta: value - previous };
  });

  return (
    <div
      ref={rootRef}
      className="hero-demo"
      data-phase={phase}
      data-running={running ? "true" : "false"}
    >
      <p className="sr-only">
        Product demo of an Atlas Support agent answering a refund question from
        Dana. While the request is read and Substrate recalls memory, the
        assistant prepares a reply. It grounds the answer in pinned facts,
        vector memories, and recent turns, then packs 4,232 of 8,000 available
        tokens into the context window. Once Dana marks the ticket resolved, the
        outcome is verified and the recalled memory scores increase.
      </p>

      <header className="hd-bar">
        <div className="hd-app" aria-hidden="true">
          <span className="hd-app-mark">
            <BrandMark size={16} />
          </span>
          <div className="hd-app-id">
            <p className="hd-app-name">Atlas Support</p>
            <p className="hd-app-sub">agent-7 · session #418</p>
          </div>
        </div>

        <ol className="hd-steps" aria-hidden="true">
          {STEPS.map((step, index) => (
            <li className="hd-step" data-state={stepState(index)} key={step}>
              <span className="hd-step-dot" />
              {step}
            </li>
          ))}
        </ol>

        <div className="hd-actions">
          <button
            type="button"
            className="hd-toggle"
            onClick={() => setPaused((value) => !value)}
            disabled={reduced}
            aria-label={toggleAria}
            title={toggleAria}
          >
            {paused || reduced ? <PlayGlyph /> : <PauseGlyph />}
            <span>{toggleLabel}</span>
          </button>
        </div>
      </header>

      <div className="hd-body">
        <section className="hd-thread" aria-hidden="true">
          <div className="hd-thread-top">
            <span className="hd-avatar">D</span>
            <div className="hd-person">
              <p className="hd-person-name">Dana Whitfield</p>
              <p className="hd-person-sub">dana@acme.io</p>
            </div>
            <span className="hd-ticket">#418</span>
          </div>

          <div className="hd-messages">
            <div className="hd-msg hd-msg-user">
              <div className="hd-msg-head">
                <span className="hd-avatar hd-avatar-sm">D</span>
                <p className="hd-msg-meta">
                  <b>Dana</b> · 09:42
                </p>
              </div>
              <p className="hd-bubble">
                How long do they have to request a refund?
              </p>
            </div>

            <div className="hd-msg hd-msg-agent">
              <div className="hd-msg-head">
                <span className="hd-avatar hd-avatar-sm hd-avatar-brand">
                  <BrandMark size={13} />
                </span>
                <p className="hd-msg-meta">
                  <b>Atlas Support</b> · 09:42
                </p>
              </div>

              <div className="hd-answer-area">
                <div className="hd-pending">
                  <p className="hd-pending-label">
                    {pendingLabel}
                    <span className="hd-dots">
                      <i />
                      <i />
                      <i />
                    </span>
                  </p>
                  <span className="hd-skeleton" style={{ width: "92%" }} />
                  <span className="hd-skeleton" style={{ width: "64%" }} />
                </div>

                <div className="hd-answer">
                  <p className="hd-reply">
                    Dana has 30 days from activation to request a refund. The
                    renewal on 12 March is covered through 11 April, and billing
                    can still adjust invoice #1042.
                  </p>
                  <p className="hd-reply-meta">
                    <span>4 memories</span>
                    <span>q_7f2c</span>
                  </p>
                  <div className="hd-outcome-slot">
                    <div className="hd-outcome">
                      <span className="hd-outcome-mark">
                        <CheckIcon size={12} />
                      </span>
                      <div className="hd-outcome-copy">
                        <p className="hd-outcome-title">Resolved by Dana</p>
                        <p className="hd-outcome-sub">
                          Refund approved · scores updated
                        </p>
                      </div>
                      <span className="hd-outcome-plus">+1 verified</span>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </div>

          <div className="hd-composer">
            <span className="hd-composer-text">Message Dana...</span>
            <span className="hd-send">
              <SendGlyph />
            </span>
          </div>
        </section>

        <section className="hd-context" aria-hidden="true">
          <div className="hd-context-head">
            <div>
              <p className="hd-context-title">Context</p>
              <p className="hd-context-sub">Built for this turn</p>
            </div>
            <p className="hd-tokens">
              <b>{used.toLocaleString("en-US")}</b>
              <span> / {TOTAL_TOKENS.toLocaleString("en-US")} tokens</span>
            </p>
          </div>

          <div className="hd-budget">
            <span
              className="hd-seg hd-seg-fact"
              style={{ "--w": "3.05%", "--d": "120ms" } as CSSVars}
            >
              <i />
            </span>
            <span
              className="hd-seg hd-seg-memory"
              style={{ "--w": "44.275%", "--d": "450ms" } as CSSVars}
            >
              <i />
            </span>
            <span
              className="hd-seg hd-seg-recent"
              style={{ "--w": "5.575%", "--d": "1150ms" } as CSSVars}
            >
              <i />
            </span>
          </div>

          <div className="hd-legend">
            <span>
              <i className="hd-key hd-key-fact" />
              Facts <b>244t</b>
            </span>
            <span>
              <i className="hd-key hd-key-memory" />
              Memory <b>3,542t</b>
            </span>
            <span>
              <i className="hd-key hd-key-recent" />
              Recent <b>446t</b>
            </span>
            <span>
              <i className="hd-key hd-key-free" />
              Free <b>3,768t</b>
            </span>
          </div>

          <div className="hd-groups">
            <div className="hd-group hd-group-facts">
              <div className="hd-group-head">
                <h3>Pinned facts</h3>
                <span>244t</span>
              </div>
              <div className="hd-list">
                {facts.map((fact, index) => (
                  <p
                    className="hd-item hd-fact"
                    style={{ "--i": index } as CSSVars}
                    key={fact}
                  >
                    {fact}
                  </p>
                ))}
              </div>
            </div>

            <div className="hd-group hd-group-memory">
              <div className="hd-group-head">
                <h3>Recalled memories</h3>
                <span>4 of 11</span>
              </div>
              <div className="hd-list">
                {scores.map((item, index) => (
                  <div
                    className="hd-item hd-memory"
                    style={{ "--i": index } as CSSVars}
                    key={item.text}
                  >
                    <span className="hd-memory-text">{item.text}</span>
                    <span className="hd-score">
                      <span className="hd-score-val">
                        {item.value.toFixed(3)}
                      </span>
                      <span className="hd-score-delta">
                        {cycles > 0 ? `+${item.delta.toFixed(3)}` : ""}
                      </span>
                    </span>
                  </div>
                ))}
                <p
                  className="hd-item hd-more"
                  style={{ "--i": 4 } as CSSVars}
                >
                  <span>7 more memories recalled</span>
                  <span>2,082t</span>
                </p>
              </div>
            </div>

            <div className="hd-group hd-group-recent">
              <div className="hd-group-head">
                <h3>Recent turns</h3>
                <span>446t</span>
              </div>
              <div className="hd-list">
                {recentTurns.map((turn, index) => (
                  <div
                    className="hd-item hd-turn"
                    style={{ "--i": index } as CSSVars}
                    key={turn.text}
                  >
                    <span className="hd-turn-role">{turn.role}</span>
                    <span className="hd-turn-text">{turn.text}</span>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </section>
      </div>
    </div>
  );
}
