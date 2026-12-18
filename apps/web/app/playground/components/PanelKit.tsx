"use client";

import type { ReactNode } from "react";
import { Icon } from "./icons";

export function panelErrorText(error: unknown): string {
  return error instanceof Error ? error.message : String(error);
}

export function PanelHead({
  title,
  subtitle,
  onRefresh,
  children,
}: {
  title: string;
  subtitle?: string;
  onRefresh: () => void;
  children?: ReactNode;
}) {
  return (
    <div className="pg-panel-head">
      <div className="pg-panel-head-text">
        <div className="pg-panel-title">{title}</div>
        {subtitle && <div className="pg-panel-sub">{subtitle}</div>}
      </div>
      <div className="pg-panel-head-actions">
        {children}
        <button
          type="button"
          className="pg-icon-btn"
          onClick={onRefresh}
          title="Refresh"
          aria-label={`Refresh ${title}`}
        >
          <Icon name="refresh" size={15} />
        </button>
      </div>
    </div>
  );
}

export function PanelLoading({ label = "Loading real data from the cluster" }: { label?: string }) {
  return (
    <div className="pg-panel-state" role="status">
      <span className="pg-spinner" aria-hidden="true" />
      <span>{label}</span>
    </div>
  );
}

export function PanelError({ message, onRetry }: { message: string; onRetry?: () => void }) {
  return (
    <div className="pg-panel-error" role="alert">
      <div className="pg-panel-error-row">
        <Icon name="alert" size={16} />
        <span>{message}</span>
      </div>
      {onRetry && (
        <button type="button" className="pg-link-btn" onClick={onRetry}>
          Try again
        </button>
      )}
    </div>
  );
}

export function PanelSection({
  title,
  meta,
  children,
}: {
  title: string;
  meta?: ReactNode;
  children: ReactNode;
}) {
  return (
    <section className="pg-panel-section">
      <div className="pg-panel-section-head">
        <span className="pg-panel-section-title">{title}</span>
        {meta !== undefined && <span className="pg-panel-section-meta">{meta}</span>}
      </div>
      {children}
    </section>
  );
}
