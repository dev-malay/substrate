export const runtime = "nodejs";

const NODE_PORTS: Record<string, number> = {
  "1": 3200,
  "2": 3201,
  "3": 3202,
};

const PORT_TO_NODE: Record<number, number> = {
  3200: 1,
  3201: 2,
  3202: 3,
};

type QueryValue = string | number | boolean | null | undefined;

type CallInput = {
  node?: number | string;
  method?: string;
  path?: string;
  body?: unknown;
  query?: Record<string, QueryValue>;
  followRedirects?: boolean;
};

type RedirectHop = {
  status: number;
  from_node: number;
  from_port: number;
  to_node: number;
  to_port: number;
  location: string;
};

type FetchOutcome = {
  status: number;
  headers: Headers;
  text: string;
  retryAfter: string | null;
};

async function fetchOnce(
  port: number,
  method: string,
  pathWithQuery: string,
  body: unknown,
  hasBody: boolean,
): Promise<FetchOutcome> {
  const res = await fetch(`http://127.0.0.1:${port}${pathWithQuery}`, {
    method,
    headers: hasBody ? { "content-type": "application/json" } : undefined,
    body: hasBody ? JSON.stringify(body) : undefined,
    redirect: "manual",
    cache: "no-store",
    signal: AbortSignal.timeout(90000),
  });
  const text = await res.text();
  return {
    status: res.status,
    headers: res.headers,
    text,
    retryAfter: res.headers.get("retry-after"),
  };
}

function parseBody(contentType: string, text: string): unknown {
  if (!text) return null;
  if (contentType.includes("application/json")) {
    try {
      return JSON.parse(text);
    } catch {
      return text;
    }
  }
  return text;
}

export async function POST(req: Request): Promise<Response> {
  let input: CallInput;
  try {
    input = (await req.json()) as CallInput;
  } catch {
    return Response.json({ error: "bad json body" }, { status: 400 });
  }

  const nodeKey = String(input.node ?? "1");
  let port = NODE_PORTS[nodeKey];
  let nodeId = Number(nodeKey);
  if (!port) {
    const numeric = Number(input.node);
    if (PORT_TO_NODE[numeric]) {
      port = numeric;
      nodeId = PORT_TO_NODE[numeric]!;
    } else {
      return Response.json({ error: "unknown node" }, { status: 400 });
    }
  }

  const method = String(input.method || "GET").toUpperCase();
  if (!["GET", "POST", "PUT", "DELETE"].includes(method)) {
    return Response.json({ error: "unsupported method" }, { status: 400 });
  }

  const rawPath = String(input.path || "");
  if (!rawPath.startsWith("/") || rawPath.startsWith("//") || rawPath.includes("://")) {
    return Response.json({ error: "path must be a relative API path" }, { status: 400 });
  }

  let pathWithQuery = rawPath;
  if (input.query && typeof input.query === "object") {
    const params = new URLSearchParams();
    for (const [key, value] of Object.entries(input.query)) {
      if (value === null || value === undefined) continue;
      params.set(key, String(value));
    }
    const qs = params.toString();
    if (qs) pathWithQuery += (pathWithQuery.includes("?") ? "&" : "?") + qs;
  }

  const hasBody = input.body !== undefined && method !== "GET";
  const follow = input.followRedirects !== false;
  const started = Date.now();
  const redirects: RedirectHop[] = [];
  let currentPort = port;
  let currentPath = pathWithQuery;

  try {
    for (let hop = 0; hop <= 5; hop += 1) {
      const outcome = await fetchOnce(currentPort, method, currentPath, input.body, hasBody);
      const location = outcome.headers.get("location");
      if (outcome.status >= 300 && outcome.status < 400 && location) {
        const target = new URL(location, `http://127.0.0.1:${currentPort}`);
        const targetPort = Number(target.port || "80");
        const targetNode = PORT_TO_NODE[targetPort];
        if (!targetNode) {
          return Response.json(
            {
              ok: false,
              status: outcome.status,
              node_id: nodeId,
              port: currentPort,
              redirects,
              duration_ms: Date.now() - started,
              error: `redirect left the playground cluster: ${location}`,
            },
            { status: 200 },
          );
        }
        redirects.push({
          status: outcome.status,
          from_node: nodeId,
          from_port: currentPort,
          to_node: targetNode,
          to_port: targetPort,
          location,
        });
        if (!follow || hop === 5) {
          return Response.json({
            ok: false,
            status: outcome.status,
            node_id: nodeId,
            port: currentPort,
            redirects,
            duration_ms: Date.now() - started,
            content_type: outcome.headers.get("content-type") || "application/json",
            body: null,
          });
        }
        currentPort = targetPort;
        nodeId = targetNode;
        currentPath = target.pathname + target.search;
        continue;
      }

      const contentType = outcome.headers.get("content-type") || "";
      return Response.json({
        ok: outcome.status >= 200 && outcome.status < 300,
        status: outcome.status,
        node_id: nodeId,
        port: currentPort,
        redirects,
        duration_ms: Date.now() - started,
        content_type: contentType || "text/plain",
        body: parseBody(contentType, outcome.text),
      });
    }
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error);
    return Response.json({
      ok: false,
      status: 0,
      node_id: nodeId,
      port: currentPort,
      redirects,
      duration_ms: Date.now() - started,
      error: message,
      body: { error: message },
      content_type: "application/json",
    });
  }

  return Response.json({
    ok: false,
    status: 0,
    node_id: nodeId,
    port: currentPort,
    redirects,
    duration_ms: Date.now() - started,
    error: "too many redirects",
  });
}
