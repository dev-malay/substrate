import { existsSync, readFileSync } from "node:fs";
import { resolve } from "node:path";

export const runtime = "nodejs";

type ChatConfig = {
  ready: boolean;
  provider: "gemini" | "openai" | null;
  model: string | null;
  apiKey: string;
  url: string;
  reason?: string;
};

const RETRYABLE = new Set([408, 425, 429, 500, 502, 503, 504]);

function parseEnv(content: string): Record<string, string> {
  const out: Record<string, string> = {};
  for (const raw of content.split(/\r?\n/)) {
    const line = raw.trim();
    if (!line || line.startsWith("#")) continue;
    const idx = line.indexOf("=");
    if (idx <= 0) continue;
    const key = line.slice(0, idx).trim();
    let value = line.slice(idx + 1).trim();
    if (
      (value.startsWith('"') && value.endsWith('"')) ||
      (value.startsWith("'") && value.endsWith("'"))
    ) {
      value = value.slice(1, -1);
    }
    out[key] = value;
  }
  return out;
}

function loadApiEnv(): Record<string, string> {
  const candidates = [
    resolve(process.cwd(), "../api/.env"),
    resolve(process.cwd(), "apps/api/.env"),
    resolve(process.cwd(), "../../apps/api/.env"),
  ];
  for (const file of candidates) {
    try {
      if (existsSync(file)) {
        return parseEnv(readFileSync(file, "utf8"));
      }
    } catch {
      // try next candidate
    }
  }
  return {};
}

function chatUrl(baseUrl: string): string {
  const base = baseUrl.trim().replace(/\/+$/, "");
  const last = base.split("/").pop() || "";
  const hasVersionPath = /^v\d/.test(last) || last === "openai";
  return base + (hasVersionPath ? "" : "/v1") + "/chat/completions";
}

function getChatConfig(): ChatConfig {
  const fileEnv = loadApiEnv();
  const env = (key: string): string => (fileEnv[key] ?? process.env[key] ?? "").trim();

  const kinds = [
    env("SUMMARIZER").toLowerCase(),
    env("KNOWLEDGE_EXTRACTOR").toLowerCase(),
    env("EMBEDDING_PROVIDER").toLowerCase(),
  ];
  let provider: "gemini" | "openai" | null = null;
  for (const kind of kinds) {
    if (kind === "gemini" || kind === "openai") {
      provider = kind;
      break;
    }
  }
  if (!provider) {
    if (env("GEMINI_API_KEY") || env("CHAT_API_KEY")) provider = "gemini";
    else if (env("OPENAI_API_KEY")) provider = "openai";
  }

  if (provider === "gemini") {
    const apiKey = env("CHAT_API_KEY") || env("GEMINI_API_KEY");
    const baseUrl =
      env("CHAT_BASE_URL") ||
      env("GEMINI_BASE_URL") ||
      "https://generativelanguage.googleapis.com/v1beta/openai";
    const model = env("CHAT_MODEL") || "gemini-3.5-flash-lite";
    return {
      ready: apiKey.length > 0,
      provider,
      model,
      apiKey,
      url: chatUrl(baseUrl),
      reason: apiKey ? undefined : "GEMINI_API_KEY is empty in apps/api/.env",
    };
  }

  if (provider === "openai") {
    const apiKey = env("CHAT_API_KEY") || env("OPENAI_API_KEY");
    const baseUrl = env("CHAT_BASE_URL") || env("OPENAI_BASE_URL") || "https://api.openai.com";
    const model = env("CHAT_MODEL") || "gpt-4o-mini";
    return {
      ready: apiKey.length > 0,
      provider,
      model,
      apiKey,
      url: chatUrl(baseUrl),
      reason: apiKey ? undefined : "OPENAI_API_KEY is empty in apps/api/.env",
    };
  }

  return {
    ready: false,
    provider: null,
    model: null,
    apiKey: "",
    url: "",
    reason: "No real chat provider is configured in apps/api/.env",
  };
}

const MEMORY_PROMPT =
  "You are a helpful assistant with access to retrieved memory from Substrate. Use the supplied memory context when it is relevant, and prefer it for questions about the user, their accounts, or earlier conversation. If the context does not cover the question, answer naturally without inventing stored facts. Be concise.";

const PLAIN_PROMPT =
  "You are a helpful assistant with no memory of earlier conversation and no access to external memory. Answer the question naturally and concisely using only the question and general knowledge.";

function sleep(ms: number): Promise<void> {
  return new Promise((resolveSleep) => setTimeout(resolveSleep, ms));
}

function retryDelayMs(res: Response | null, attempt: number): number {
  let delay = Math.min(1500 * 2 ** attempt, 30000);
  if (res) {
    const retryAfter = res.headers.get("retry-after");
    if (retryAfter) {
      const secs = Number(retryAfter);
      if (Number.isFinite(secs) && secs > 0) delay = Math.min(secs * 1000 + 250, 60000);
      else {
        const at = Date.parse(retryAfter);
        if (Number.isFinite(at)) delay = Math.min(Math.max(0, at - Date.now()) + 250, 60000);
      }
    }
  }
  return delay;
}

function compact(text: string, limit = 260): string {
  const clean = text.replace(/\s+/g, " ").trim();
  return clean.length > limit ? clean.slice(0, limit) + "..." : clean;
}

async function askModel(
  config: ChatConfig,
  question: string,
  context: string,
  useContext: boolean,
): Promise<string> {
  const body = JSON.stringify({
    model: config.model,
    temperature: 0,
    messages: [
      { role: "system", content: useContext ? MEMORY_PROMPT : PLAIN_PROMPT },
      useContext
        ? {
            role: "user",
            content: `Substrate memory context:\n${context}\n\nQuestion: ${question}`,
          }
        : { role: "user", content: question },
    ],
  });

  let lastError = "chat request failed";
  for (let attempt = 0; attempt < 4; attempt += 1) {
    let res: Response;
    try {
      res = await fetch(config.url, {
        method: "POST",
        headers: {
          authorization: "Bearer " + config.apiKey,
          "content-type": "application/json",
        },
        body,
        signal: AbortSignal.timeout(60000),
        cache: "no-store",
      });
    } catch (error) {
      lastError = error instanceof Error ? error.message : String(error);
      if (attempt < 3) {
        await sleep(Math.min(1500 * 2 ** attempt, 15000));
        continue;
      }
      throw new Error(`chat provider network error: ${lastError}`);
    }

    if (RETRYABLE.has(res.status) && attempt < 3) {
      const delay = retryDelayMs(res, attempt);
      await res.text().catch(() => "");
      await sleep(delay);
      continue;
    }
    if (!res.ok) {
      const detail = compact(await res.text().catch(() => ""));
      throw new Error(`chat provider returned ${res.status}: ${detail || "no detail"}`);
    }
    let data: { choices?: Array<{ message?: { content?: string } }> };
    try {
      data = (await res.json()) as { choices?: Array<{ message?: { content?: string } }> };
    } catch {
      throw new Error("chat provider returned invalid JSON");
    }
    const answer = data.choices?.[0]?.message?.content;
    if (typeof answer !== "string" || !answer.trim()) {
      throw new Error("chat provider returned an empty answer");
    }
    return answer.trim();
  }
  throw new Error(lastError);
}

export async function GET(): Promise<Response> {
  const config = getChatConfig();
  return Response.json({
    ready: config.ready,
    provider: config.provider,
    model: config.model,
    reason: config.reason,
  });
}

export async function POST(req: Request): Promise<Response> {
  let input: { question?: unknown; context?: unknown; use_context?: unknown; mode?: unknown };
  try {
    input = (await req.json()) as {
      question?: unknown;
      context?: unknown;
      use_context?: unknown;
      mode?: unknown;
    };
  } catch {
    return Response.json({ error: "bad json body" }, { status: 400 });
  }
  if (typeof input.question !== "string" || !input.question.trim()) {
    return Response.json({ error: "question required" }, { status: 400 });
  }
  if (input.question.length > 4000) {
    return Response.json({ error: "question too long" }, { status: 400 });
  }
  if (input.context !== undefined && typeof input.context !== "string") {
    return Response.json({ error: "context must be a string" }, { status: 400 });
  }
  const context = typeof input.context === "string" ? input.context : "";
  if (context.length > 80000) {
    return Response.json({ error: "context too long" }, { status: 400 });
  }

  const config = getChatConfig();
  if (!config.ready) {
    return Response.json(
      { error: config.reason || "Chat provider is not configured" },
      { status: 503 },
    );
  }

  const useContext = input.use_context !== false && input.mode !== "plain";

  const started = Date.now();
  try {
    const answer = await askModel(
      config,
      input.question.trim(),
      context.trim() ? context.trim() : "(none)",
      useContext,
    );
    return Response.json({
      answer,
      provider: config.provider,
      model: config.model,
      mode: useContext ? "memory" : "plain",
      used_context: useContext && context.trim().length > 0,
      duration_ms: Date.now() - started,
    });
  } catch (error) {
    return Response.json(
      { error: error instanceof Error ? error.message : String(error) },
      { status: 502 },
    );
  }
}
