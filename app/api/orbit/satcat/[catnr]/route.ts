import { getSatcat, orbitRouteError } from "@/lib/server/sources/celestrak";
import type { SatcatResponse } from "@/lib/sources/celestrak/satcat-csv";

export const revalidate = 86400;

export function generateStaticParams() {
  return [];
}

export async function GET(_request: Request, { params }: { params: Promise<{ catnr: string }> }) {
  const { catnr } = await params;
  if (!/^\d{1,9}$/.test(catnr) || Number(catnr) === 0) {
    return Response.json({ detail: "Invalid catalog number." }, { status: 404 });
  }
  try {
    const result = await getSatcat(Number(catnr));
    const body: SatcatResponse = result.status === "error" ? orbitRouteError(result, revalidate)
      : { ...result, retrievedAt: new Date(result.retrievedAt).toISOString() };
    return Response.json(body);
  } catch {
    return Response.json(orbitRouteError({
      status: "error", kind: "request", detail: "Could not load the catalog record.",
    }, revalidate));
  }
}
