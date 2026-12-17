import { config } from "./config.js";
import {
  embeddingProviderSettings,
  isRetryableStatus,
  openAICompatibleUrl,
  responseDetail,
  waitBeforeRetry,
} from "./openaiCompatible.js";

export interface EmbeddingProvider {
  readonly name: string;
  readonly model: string;
  embed(texts: string[]): Promise<number[][]>;
}

export class MockEmbeddingProvider implements EmbeddingProvider {
  readonly name = "mock";
  readonly model = "mock";
  private dim: number;

  constructor(dim?: number) {
    this.dim = dim && dim > 0 ? dim : config.embeddingDimension;
  }

  async embed(texts: string[]): Promise<number[][]> {
    return texts.map((text) => {
      const vec = new Array(this.dim).fill(0);
      for (let i = 0; i < text.length; i++) {
        vec[i % this.dim] = (vec[i % this.dim] || 0) + text.charCodeAt(i);
      }
      const norm = Math.sqrt(vec.reduce((s, v) => s + v * v, 0)) || 1;
      return vec.map((v) => v / norm);
    });
  }
}

export class RateLimitExceeded extends Error {}

export class OpenAIEmbeddingProvider implements EmbeddingProvider {
  readonly name: string;
  readonly model: string;
  private maxRetries = 5;

  constructor(
    kind: string,
    private apiKey: string,
    private baseUrl: string,
    model: string,
    private apiKeyEnv = "OPENAI_API_KEY",
  ) {
    this.name = kind;
    this.model = model;
    if (!apiKey) throw new Error(this.apiKeyEnv + " required");
  }

  async embed(texts: string[]): Promise<number[][]> {
    let attempt = 0;
    for (;;) {
      let res: Response;
      try {
        res = await fetch(openAICompatibleUrl(this.baseUrl, "/embeddings"), {
          method: "POST",
          headers: {
            authorization: "Bearer " + this.apiKey,
            "content-type": "application/json",
          },
          body: JSON.stringify({ model: this.model, input: texts }),
        });
      } catch (error) {
        if (attempt < this.maxRetries) {
          await waitBeforeRetry(null, attempt);
          attempt += 1;
          continue;
        }
        throw new Error(
          "embeddings network error (" + this.name + "/" + this.model + "): " +
            (error instanceof Error ? error.message : String(error)),
        );
      }
      if (isRetryableStatus(res.status) && attempt < this.maxRetries) {
        await waitBeforeRetry(res, attempt);
        attempt += 1;
        continue;
      }
      if (res.status === 429) {
        throw new RateLimitExceeded(
          "rate limit (" + this.name + "/" + this.model + "): " + (await responseDetail(res)),
        );
      }
      if (!res.ok) {
        throw new Error(
          "embeddings failed (" + this.name + "/" + this.model + "): " +
            res.status + " " + (await responseDetail(res)),
        );
      }
      const json = (await res.json()) as {
        data?: Array<{ embedding: number[]; index?: number }>;
      };
      if (!Array.isArray(json.data) || json.data.length === 0) {
        throw new Error("embeddings response had no data (" + this.name + "/" + this.model + ")");
      }
      return [...json.data]
        .sort((a, b) => (a.index ?? 0) - (b.index ?? 0))
        .map((d) => d.embedding);
    }
  }
}

export function makeEmbeddingProvider(): EmbeddingProvider {
  const kind = (process.env.EMBEDDING_PROVIDER || "mock").trim().toLowerCase();
  if (kind === "mock") return new MockEmbeddingProvider();
  const settings = embeddingProviderSettings(kind);
  if (!settings) throw new Error("unsupported EMBEDDING_PROVIDER: " + kind);
  return new OpenAIEmbeddingProvider(
    settings.kind,
    settings.apiKey,
    settings.baseUrl,
    settings.model,
    settings.apiKeyEnv,
  );
}
