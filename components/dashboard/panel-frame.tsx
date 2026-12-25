import type { ReactNode } from "react";
import { PanelViewLink } from "./panel-view-link.client";

export type PanelView = "dashboard" | "expanded";

type PanelFrameProps = {
  id: string;
  title: string;
  label?: string;
  state: "loading" | "ready" | "empty" | "error" | "placeholder";
  view?: PanelView;
  render?: string;
  expandedHref?: string;
  children: ReactNode;
};

export function PanelFrame({ id, title, label, state, render, children, view = "dashboard", expandedHref }: PanelFrameProps) {
  const Heading = view === "expanded" ? "h1" : "h2";
  return (
    <section
      aria-labelledby={`${id}-heading`}
      aria-busy={state === "loading" || undefined}
      className="panel"
      data-panel={id}
      data-state={state}
      data-render={render}
      data-view={view}
    >
      <header className="panel-header">
        <Heading id={`${id}-heading`}>
          {expandedHref && view === "dashboard" ? (
            <PanelViewLink href={expandedHref} className="panel-title-link" title={`Open ${title} in full screen`}>
              {title}
              <svg aria-hidden="true" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round">
                <path d="M6 3h7v7M13 3l-9 9" />
              </svg>
            </PanelViewLink>
          ) : title}
        </Heading>
        {label && <p>{label}</p>}
      </header>
      {children}
    </section>
  );
}
