export type PanelError = {
  status: "error";
  detail: string;
} & (
  | { kind: "request" | "http" | "parse" | "schema" }
  | { kind: "rate_limit"; retryAt?: number }
);

export type PanelResult<T> =
  | { status: "ready"; data: T }
  | { status: "empty" }
  | PanelError;
