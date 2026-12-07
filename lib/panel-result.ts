export type PanelError = {
  status: "error";
  kind: "request" | "http" | "parse" | "schema" | "rate_limit";
  detail: string;
};

export type PanelResult<T> =
  | { status: "ready"; data: T }
  | { status: "empty" }
  | PanelError;
