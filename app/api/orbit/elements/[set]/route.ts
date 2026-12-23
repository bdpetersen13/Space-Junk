import { elementsResponse, orbitRouteError } from "@/lib/server/sources/celestrak";
import { isSetId } from "@/lib/sources/celestrak/sets";

// The active CSV uses no-store while the compact route output is cached by ISR.
export const dynamic = "force-static";
export const revalidate = 7200;

export function generateStaticParams() {
  return [];
}

export async function GET(_request: Request, { params }: { params: Promise<{ set: string }> }) {
  const { set } = await params;
  if (!isSetId(set)) return Response.json({ detail: "Unknown orbital element set." }, { status: 404 });
  try {
    return Response.json(await elementsResponse(set));
  } catch {
    return Response.json(orbitRouteError({
      status: "error", kind: "request", detail: "Could not load the orbital element set.",
    }, revalidate));
  }
}
