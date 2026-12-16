"use client";

import { useEffect, useRef, useState } from "react";
import { CheckIcon, CopyIcon } from "./icons";

type CodeBlockProps = {
  code: string;
  label?: string;
  output?: boolean;
};

export function CodeBlock({
  code,
  label = "Terminal",
  output = false,
}: CodeBlockProps) {
  const [copied, setCopied] = useState(false);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    return () => {
      if (timer.current) clearTimeout(timer.current);
    };
  }, []);

  async function copy() {
    try {
      await navigator.clipboard.writeText(code);
    } catch {
      const textarea = document.createElement("textarea");
      textarea.value = code;
      textarea.setAttribute("readonly", "true");
      textarea.style.position = "fixed";
      textarea.style.opacity = "0";
      document.body.appendChild(textarea);
      textarea.select();
      document.execCommand("copy");
      document.body.removeChild(textarea);
    }
    setCopied(true);
    if (timer.current) clearTimeout(timer.current);
    timer.current = setTimeout(() => setCopied(false), 1600);
  }

  return (
    <div className="code-panel">
      <div className="code-head">
        <span className="code-label">{label}</span>
        <button
          type="button"
          className={copied ? "code-copy copied" : "code-copy"}
          onClick={copy}
          aria-label={copied ? "Copied to clipboard" : "Copy code"}
        >
          {copied ? <CheckIcon /> : <CopyIcon />}
          {copied ? "Copied" : "Copy"}
        </button>
      </div>
      <pre className={output ? "code-body output" : "code-body"} tabIndex={0}>
        <code>{code}</code>
      </pre>
    </div>
  );
}
