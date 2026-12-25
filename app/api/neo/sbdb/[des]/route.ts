import { getSbdb } from "@/lib/server/sources/jpl-ssd";
import { isValidSbdbDesignation, type SbdbResponse } from "@/lib/sources/jpl/sbdb";

export const revalidate = 86400;

export function generateStaticParams() {
  return [];
}

export async function GET(_request: Request, { params }: { params: Promise<{ des: string }> }) {
  const { des } = await params;
  let decoded: string;
  try {
    decoded = decodeURIComponent(des);
  } catch {
    return Response.json({ detail: "Invalid object designation." }, { status: 404 });
  }

  if (!isValidSbdbDesignation(decoded)) {
    return Response.json({ detail: "Invalid object designation." }, { status: 404 });
  }

  try {
    const result = await getSbdb(decoded.trim());
    const retrievedAt = new Date(result.retrievedAt).toISOString();
    if (result.status === "error") {
      const errorBody: SbdbResponse = {
        status: "error",
        kind: result.kind,
        detail: result.detail,
        ...(result.retryAt !== undefined ? { retryAt: result.retryAt } : {}),
        retrievedAt,
      };
      return Response.json(errorBody);
    }

    const body: SbdbResponse = result.data.found
      ? { status: "ready", data: result.data.record, retrievedAt }
      : { status: "empty", detail: result.data.detail, retrievedAt };
    return Response.json(body);
  } catch {
    const fallback: SbdbResponse = {
      status: "error",
      kind: "request",
      detail: "Could not load Small-Body Database details.",
      retrievedAt: new Date().toISOString(),
    };
    return Response.json(fallback);
  }
}
