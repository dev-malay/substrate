export type ProviderSettings = {
  kind: string;
  apiKey: string;
  baseUrl: string;
  model: string;
  apiKeyEnv: string;
};

type ProviderPreset = {
  baseUrl: string;
  embeddingModel: string;
  chatModel: string;
  apiKeyEnv: string;
};

const PRESETS: Record<string, ProviderPreset> = {
  openai: {
    baseUrl: "https://api.openai.com",
    embeddingModel: "text-embedding-3-small",
    chatModel: "gpt-4o-mini",
    apiKeyEnv: "OPENAI_API_KEY",
  },
  gemini: {
    baseUrl: "https://generativelanguage.googleapis.com/v1beta/openai",
    embeddingModel: "gemini-embedding-001",
    chatModel: "gemini-3.5-flash-lite",
    apiKeyEnv: "GEMINI_API_KEY",
  },
};

function env(name: string): string {
  return (process.env[name] || "").trim();
}

function firstEnv(names: string[]): string {
  for (const name of names) {
    const value = env(name);
    if (value) return value;
  }
  return "";
}

// Accepts both host-only bases (https://api.openai.com) and bases that already
// include a version path (https://api.openai.com/v1,
// https://generativelanguage.googleapis.com/v1beta/openai).
export function openAICompatibleUrl(baseUrl: string, path: string): string {
  const base = baseUrl.trim().replace(/\/+$/, "");
  const last = base.split("/").pop() || "";
  const hasVersionPath = /^v\d/.test(last) || last === "openai";
  return base + (hasVersionPath ? "" : "/v1") + path;
}

export function embeddingProviderSettings(rawKind: string): ProviderSettings | null {
  const kind = rawKind.trim().toLowerCase();
  const preset = PRESETS[kind];
  if (!preset) return null;
  const prefix = kind.toUpperCase();
  return {
    kind,
    apiKey: firstEnv(["EMBEDDING_API_KEY", preset.apiKeyEnv]),
    baseUrl: firstEnv(["EMBEDDING_BASE_URL", `${prefix}_BASE_URL`]) || preset.baseUrl,
    model: firstEnv(["EMBEDDING_MODEL"]) || preset.embeddingModel,
    apiKeyEnv: preset.apiKeyEnv,
  };
}

export function chatProviderSettings(
  rawKind: string,
  role: "knowledge" | "summary",
): ProviderSettings | null {
  const kind = rawKind.trim().toLowerCase();
  const preset = PRESETS[kind];
  if (!preset) return null;
  const prefix = kind.toUpperCase();
  const roleModelEnv = role === "knowledge" ? "KNOWLEDGE_MODEL" : "SUMMARIZER_MODEL";
  return {
    kind,
    apiKey: firstEnv(["CHAT_API_KEY", preset.apiKeyEnv]),
    baseUrl: firstEnv(["CHAT_BASE_URL", `${prefix}_BASE_URL`]) || preset.baseUrl,
    model: firstEnv([roleModelEnv, "CHAT_MODEL"]) || preset.chatModel,
    apiKeyEnv: preset.apiKeyEnv,
  };
}

export async function responseDetail(res: Response): Promise<string> {
  try {
    const text = (await res.text()).replace(/\s+/g, " ").trim();
    return text.length > 300 ? text.slice(0, 300) + "..." : text;
  } catch {
    return "";
  }
}

export function isRetryableStatus(status: number): boolean {
  return (
    status === 408 ||
    status === 425 ||
    status === 429 ||
    status === 500 ||
    status === 502 ||
    status === 503 ||
    status === 504
  );
}

function parseDelayHintMs(text: string): number | null {
  const patterns = [
    /"retryDelay"\s*:\s*"(\d+(?:\.\d+)?)s"/i,
    /"retry_after"\s*:\s*(\d+(?:\.\d+)?)/i,
    /retry in (\d+(?:\.\d+)?)\s*s/i,
  ];
  for (const pattern of patterns) {
    const match = text.match(pattern);
    if (!match) continue;
    const secs = Number(match[1]);
    if (Number.isFinite(secs) && secs > 0) return secs * 1000;
  }
  return null;
}

async function retryHintMs(res: Response): Promise<number | null> {
  const retryAfter = res.headers.get("retry-after");
  if (retryAfter) {
    const secs = Number(retryAfter);
    if (Number.isFinite(secs) && secs > 0) return secs * 1000;
    const at = Date.parse(retryAfter);
    if (Number.isFinite(at)) return Math.max(0, at - Date.now());
  }
  try {
    return parseDelayHintMs(await res.clone().text());
  } catch {
    return null;
  }
}

export async function waitBeforeRetry(res: Response | null, attempt: number): Promise<void> {
  let delay = Math.min(1000 * 2 ** attempt, 30000);
  if (res) {
    const hinted = await retryHintMs(res);
    if (hinted !== null && hinted > 0) {
      delay = Math.min(hinted + 250, 60000);
    }
  }
  await new Promise((r) => setTimeout(r, delay));
}
