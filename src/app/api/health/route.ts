/**
 * GET /api/health: says the server is up, for Docker's health check and
 * load balancers. It reads nothing, calls no one and returns no data.
 */
export const dynamic = "force-static";

export function GET() {
  return new Response("ok\n", { headers: { "Content-Type": "text/plain; charset=utf-8" } });
}
