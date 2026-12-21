import "server-only";
import { updateTag } from "next/cache";
import { canRetry } from "@/lib/sources/http";

// Call from a Server Action. Read the cached result with revalidateOnRead: false
// so an automatic refresh cannot race the explicit updateTag.
export async function retrySource(
  tag: string,
  readCurrent: () => Promise<{ status: "ready" | "empty" } | { status: "error"; nextAttemptAt?: number }>,
) {
  const result = await readCurrent();
  if (result.status !== "error" || !canRetry(result.nextAttemptAt, Date.now())) return false;
  updateTag(tag);
  return true;
}
