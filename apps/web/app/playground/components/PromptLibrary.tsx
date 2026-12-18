"use client";

import {
  useEffect,
  useId,
  useMemo,
  useRef,
  useState,
  type KeyboardEvent as ReactKeyboardEvent,
} from "react";
import { PROMPT_GROUPS, promptCount } from "../prompt-catalog";
import { truncate } from "../format";
import { Icon, type IconName } from "./icons";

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

export function PromptLibrary({
  onClose,
  onPick,
}: {
  onClose: () => void;
  onPick: (prompt: string) => void;
}) {
  const [query, setQuery] = useState("");
  const [activeIndex, setActiveIndex] = useState(0);
  const inputRef = useRef<HTMLInputElement | null>(null);
  const previousFocusRef = useRef<HTMLElement | null>(null);
  const baseId = useId().replace(/[^a-zA-Z0-9_-]/g, "") || "pg-cmdk";

  const groups = useMemo(() => {
    const q = query.trim().toLowerCase();
    return PROMPT_GROUPS.map((group) => {
      const groupMatch =
        !q ||
        group.title.toLowerCase().includes(q) ||
        group.blurb.toLowerCase().includes(q);
      const prompts = groupMatch
        ? group.prompts
        : group.prompts.filter(
            (item) =>
              item.label.toLowerCase().includes(q) || item.prompt.toLowerCase().includes(q),
          );
      return { group, prompts };
    }).filter((entry) => entry.prompts.length > 0);
  }, [query]);

  const sections = useMemo(() => {
    let offset = 0;
    return groups.map(({ group, prompts }) => {
      const start = offset;
      offset += prompts.length;
      return { group, prompts, start };
    });
  }, [groups]);

  const flat = useMemo(() => groups.flatMap(({ prompts }) => prompts), [groups]);
  const clampedIndex = flat.length === 0 ? -1 : Math.min(activeIndex, flat.length - 1);
  const activeEntry = clampedIndex >= 0 ? flat[clampedIndex] : undefined;

  // Return focus to the opener when the palette closes.
  useEffect(() => {
    previousFocusRef.current =
      document.activeElement instanceof HTMLElement ? document.activeElement : null;
    inputRef.current?.focus();
    return () => {
      const previous = previousFocusRef.current;
      if (previous && document.contains(previous)) previous.focus();
    };
  }, []);

  // Escape closes even if focus leaves the dialog.
  useEffect(() => {
    function onKeyDown(event: KeyboardEvent) {
      if (event.key === "Escape") {
        event.preventDefault();
        onClose();
      }
    }
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [onClose]);

  // Keep the active option visible while arrowing through the list.
  useEffect(() => {
    if (clampedIndex < 0) return;
    const option = document.getElementById(`${baseId}-opt-${clampedIndex}`);
    option?.scrollIntoView({ block: "nearest" });
  }, [clampedIndex, baseId]);

  function handleKeyDown(event: ReactKeyboardEvent<HTMLDivElement>) {
    const total = flat.length;
    if (event.key === "ArrowDown") {
      event.preventDefault();
      if (total > 0) setActiveIndex((clampedIndex + 1) % total);
    } else if (event.key === "ArrowUp") {
      event.preventDefault();
      if (total > 0) setActiveIndex((clampedIndex - 1 + total) % total);
    } else if (event.key === "Home") {
      event.preventDefault();
      if (total > 0) setActiveIndex(0);
    } else if (event.key === "End") {
      event.preventDefault();
      if (total > 0) setActiveIndex(total - 1);
    } else if (event.key === "Enter") {
      const target = event.target as HTMLElement;
      if (target.tagName === "INPUT" && activeEntry) {
        event.preventDefault();
        onPick(activeEntry.prompt);
      }
    }
  }

  return (
    <div
      className="pg-cmdk-layer"
      onMouseDown={(event) => {
        if (event.target === event.currentTarget) onClose();
      }}
    >
      <div
        className="pg-cmdk"
        role="dialog"
        aria-modal="true"
        aria-label="Prompt library"
        onKeyDown={handleKeyDown}
      >
        <div className="pg-cmdk-search">
          <Icon name="search" size={17} />
          <input
            ref={inputRef}
            type="text"
            role="combobox"
            aria-expanded={true}
            aria-controls={`${baseId}-list`}
            aria-activedescendant={activeEntry ? `${baseId}-opt-${clampedIndex}` : undefined}
            aria-autocomplete="list"
            aria-label="Search prompts"
            value={query}
            onChange={(event) => {
              setQuery(event.target.value);
              setActiveIndex(0);
            }}
            placeholder="Search prompts, for example graph, feedback, checkpoint, leader"
          />
          <kbd className="pg-kbd">Esc</kbd>
        </div>

        <div
          className="pg-cmdk-list"
          id={`${baseId}-list`}
          role="listbox"
          aria-label="Prompts"
        >
          {flat.length === 0 ? (
            <div className="pg-cmdk-empty">
              No prompt matches "{query.trim()}". Clear the search to browse every group.
            </div>
          ) : (
            sections.map(({ group, prompts, start }) => (
              <div
                key={group.id}
                className="pg-cmdk-group"
                role="group"
                aria-label={group.title}
              >
                <div className="pg-cmdk-group-head">
                  <Icon name={GROUP_ICONS[group.id] || "sparkles"} size={14} />
                  <span className="pg-cmdk-group-title">{group.title}</span>
                  <span className="pg-cmdk-group-count">{prompts.length}</span>
                </div>
                {prompts.map((item, indexInGroup) => {
                  const index = start + indexInGroup;
                  const active = index === clampedIndex;
                  return (
                    <button
                      key={item.prompt}
                      type="button"
                      role="option"
                      id={`${baseId}-opt-${index}`}
                      aria-selected={active}
                      className={`pg-cmdk-row${active ? " is-active" : ""}`}
                      onClick={() => onPick(item.prompt)}
                      onMouseMove={() => {
                        if (!active) setActiveIndex(index);
                      }}
                      title={item.prompt}
                    >
                      <span className="pg-cmdk-row-copy">
                        <span className="pg-cmdk-row-label">{item.label}</span>
                        <span className="pg-cmdk-row-text">{truncate(item.prompt, 120)}</span>
                      </span>
                      <Icon name="arrow-right" size={14} />
                    </button>
                  );
                })}
              </div>
            ))
          )}
        </div>

        <div className="pg-cmdk-foot">
          <span className="pg-cmdk-key">
            <kbd className="pg-kbd">↑</kbd>
            <kbd className="pg-kbd">↓</kbd>
            Navigate
          </span>
          <span className="pg-cmdk-key">
            <kbd className="pg-kbd">Enter</kbd>
            Use prompt
          </span>
          <span className="pg-cmdk-key">
            <kbd className="pg-kbd">Esc</kbd>
            Close
          </span>
          <span className="pg-cmdk-count">
            {flat.length} of {promptCount()} prompts
          </span>
        </div>
      </div>
    </div>
  );
}
