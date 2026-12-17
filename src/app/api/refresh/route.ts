/**
 * POST /api/refresh: the Refresh button.
 *
 * Reads Jira again now instead of waiting for the 5-minute cache, then sends
 * the visitor back to the brief. Three guards keep it from being used to
 * flood the company's Jira:
 * - Only a form on Ops Brief itself may call it (the browser says where a
 *   request came from; other sites are refused).
 * - Each visitor may press it 3 times a minute, and everyone together 10
 *   times a minute.
 * - Jira itself is never asked more than once every 30 seconds (jira/sync.ts).
 *
 * The answer never contains data or error details, only a redirect.
 */
import { NextResponse, type NextRequest } from "next/server";
import { refreshBriefData } from "@/data/source";
import { clientKey, createRateLimiter } from "@/security/rate-limit";

export const dynamic = "force-dynamic";

const perVisitor = createRateLimiter({ limit: 3, windowMs: 60_000 });
const everyone = createRateLimiter({ limit: 10, windowMs: 60_000 });

function back(request: NextRequest, refresh: "done" | "limited" | "failed", retryAfter?: number) {
  const url = new URL("/", request.url);
  url.searchParams.set("refresh", refresh);
  const response = NextResponse.redirect(url, 303);
  if (retryAfter) response.headers.set("Retry-After", String(retryAfter));
  return response;
}

export async function POST(request: NextRequest) {
  // Browsers mark requests sent from another site; refuse those.
  const site = request.headers.get("sec-fetch-site");
  if (site && site !== "same-origin" && site !== "none") {
    return new NextResponse("Refresh only works from Ops Brief itself.", { status: 403 });
  }

  const mine = perVisitor.check(clientKey(request.headers));
  if (!mine.ok) return back(request, "limited", mine.retryAfterSeconds);
  const all = everyone.check("all");
  if (!all.ok) return back(request, "limited", all.retryAfterSeconds);

  try {
    await refreshBriefData();
  } catch {
    // The brief shows the safe, plain reason on its own; no details here.
    return back(request, "failed");
  }
  return back(request, "done");
}

export function GET() {
  return new NextResponse("Use the Refresh button on the brief.", { status: 405, headers: { Allow: "POST" } });
}
