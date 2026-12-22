import { parseSwpcTime } from "./time";

const types = { WAT: "Watch", WAR: "Warning", ALT: "Alert", SUM: "Summary" } as const;
const headlinePattern = /^(?:WATCH:|WARNING:|ALERT:|SUMMARY:|CANCEL)/;
const followupPattern = /^(?:CONTINUED ALERT:|EXTENDED WARNING:)/;

export type SwpcAlert = {
  productId: string;
  issuedAt: number;
  code: string;
  type: (typeof types)[keyof typeof types] | "Message";
  headline: string | null;
  message: string;
};

export function parseAlerts(raw: unknown): SwpcAlert[] | null {
  if (!Array.isArray(raw)) return null;
  const alerts: SwpcAlert[] = [];

  for (const value of raw as unknown[]) {
    if (typeof value !== "object" || value === null || !("product_id" in value) ||
      !("issue_datetime" in value) || !("message" in value)) return null;
    const { product_id: productId, issue_datetime: issueTime, message } = value;
    if (typeof productId !== "string" || !productId.trim() || typeof issueTime !== "string" ||
      typeof message !== "string") return null;
    const issuedAt = parseSwpcTime(issueTime);
    const code = message.match(/^Space Weather Message Code:[ \t]*([A-Z0-9]+)[ \t]*$/m)?.[1];
    if (issuedAt === null || !code) return null;

    const lines = message.split(/\r\n|\n|\r/).map((line) => line.trim());
    const headline = lines.find((line) => headlinePattern.test(line)) ??
      lines.find((line) => followupPattern.test(line)) ?? null;
    const prefix = code.slice(0, 3) as keyof typeof types;
    alerts.push({ productId, issuedAt, code, type: types[prefix] ?? "Message", headline, message });
  }
  return alerts.sort((a, b) => b.issuedAt - a.issuedAt);
}

export function recentAlerts(alerts: SwpcAlert[], now: Date) {
  const end = now.getTime();
  const start = end - 7 * 86_400_000;
  return alerts.filter(({ issuedAt }) => issuedAt >= start && issuedAt <= end);
}
