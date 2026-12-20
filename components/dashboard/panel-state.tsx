import type { ReactNode } from "react";
import type { PanelError } from "@/lib/panel-result";

type PanelStateProps = (
  | { state: "empty"; title: string; detail: string }
  | { state: "error"; title: string; error: PanelError; children: ReactNode }
) & { headingLevel?: 2 | 3; icon?: ReactNode };

export function PanelState(props: PanelStateProps) {
  const isError = props.state === "error";
  const kind = isError ? props.error.kind : undefined;
  const Heading = props.headingLevel === 2 ? "h2" : "h3";

  return (
    <div className="panel-state" data-error-kind={kind}>
      <div role={isError ? "alert" : undefined}>
        <Heading>
          {props.icon ?? (
            <svg
              className="state-icon"
              aria-hidden="true"
              viewBox="0 0 16 16"
              fill="none"
              stroke="currentColor"
              strokeWidth="1.5"
              strokeLinecap="round"
              strokeLinejoin="round"
            >
              {kind === "rate_limit" ? (
                <path d="M6 4v8m4-8v8" />
              ) : isError ? (
                <path d="M8 2.25 14.25 13.5H1.75L8 2.25ZM8 6.25v3.5m0 1.75v.25" />
              ) : (
                <circle cx="8" cy="8" r="5.5" />
              )}
            </svg>
          )}
          {props.title}
        </Heading>
        <p>{isError ? props.error.detail : props.detail}</p>
      </div>
      {isError && props.children}
    </div>
  );
}
