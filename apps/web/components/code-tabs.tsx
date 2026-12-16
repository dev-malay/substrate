"use client";

import { useId, useState } from "react";
import { CodeBlock } from "./code-block";

export type CodeTab = {
  label: string;
  codeLabel: string;
  code: string;
};

type CodeTabsProps = {
  tabs: [CodeTab, CodeTab];
  ariaLabel?: string;
};

export function CodeTabs({
  tabs,
  ariaLabel = "Choose your operating system",
}: CodeTabsProps) {
  const [active, setActive] = useState<0 | 1>(0);
  const id = useId();
  const current = tabs[active];

  function select(index: 0 | 1) {
    setActive(index);
    document.getElementById(`${id}-tab-${index}`)?.focus();
  }

  return (
    <div className="code-wrap">
      <div className="code-tabs" role="tablist" aria-label={ariaLabel}>
        <span
          className={active === 1 ? "code-tab-thumb right" : "code-tab-thumb"}
          aria-hidden="true"
        />
        {tabs.map((tab, index) => {
          const position = index as 0 | 1;
          return (
            <button
              key={tab.label}
              type="button"
              role="tab"
              id={`${id}-tab-${position}`}
              aria-selected={active === position}
              aria-controls={`${id}-panel`}
              tabIndex={active === position ? 0 : -1}
              className={
                active === position ? "code-tab active" : "code-tab"
              }
              onClick={() => select(position)}
              onKeyDown={(event) => {
                if (event.key === "ArrowRight" || event.key === "ArrowLeft") {
                  event.preventDefault();
                  select(position === 0 ? 1 : 0);
                }
              }}
            >
              {tab.label}
            </button>
          );
        })}
      </div>
      <div
        role="tabpanel"
        id={`${id}-panel`}
        aria-labelledby={`${id}-tab-${active}`}
      >
        <CodeBlock code={current.code} label={current.codeLabel} />
      </div>
    </div>
  );
}
