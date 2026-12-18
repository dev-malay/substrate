export const runtime = "nodejs";

const CONTROL_BASE = "http://127.0.0.1:3199";

async function forward(req: Request, pathParts: string[]): Promise<Response> {
  const incoming = new URL(req.url);
  const target = `${CONTROL_BASE}/${pathParts.map(encodeURIComponent).join("/")}${incoming.search}`;
  const method = req.method.toUpperCase();
  try {
    const init: RequestInit = {
      method,
      cache: "no-store",
      signal: AbortSignal.timeout(120000),
    };
    if (method !== "GET" && method !== "HEAD") {
      const text = await req.text();
      if (text) {
        init.body = text;
        init.headers = { "content-type": "application/json" };
      }
    }
    const res = await fetch(target, init);
    const body = await res.text();
    return new Response(body, {
      status: res.status,
      headers: {
        "content-type": res.headers.get("content-type") || "application/json",
        "cache-control": "no-store",
      },
    });
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error);
    return Response.json(
      {
        error:
          "Playground runner is not reachable on 127.0.0.1:3199. Start it with `bun run playground` in the repo root.",
        detail: message,
      },
      { status: 503 },
    );
  }
}

export async function GET(req: Request, context: { params: Promise<{ path: string[] }> }) {
  const { path } = await context.params;
  return forward(req, path);
}

export async function POST(req: Request, context: { params: Promise<{ path: string[] }> }) {
  const { path } = await context.params;
  return forward(req, path);
}
