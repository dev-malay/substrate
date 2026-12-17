import type { Message } from "../types.js";
import {
  chatProviderSettings,
  isRetryableStatus,
  openAICompatibleUrl,
  responseDetail,
  waitBeforeRetry,
} from "../openaiCompatible.js";

export interface Summarizer {
  readonly name: string;
  readonly model: string;
  summarize(messages: Message[]): Promise<string>;
}

export const SUMMARIZE_PROMPT_VERSION = "summarize_v1";

export class MockSummarizer implements Summarizer {
  readonly name = "mock";
  readonly model = "mock";

  async summarize(messages: Message[]): Promise<string> {
    const head = messages
      .slice(0, 5)
      .map((m) => `${m.role}: ${m.content.slice(0, 80)}`)
      .join("; ");
    return `Summary of ${messages.length} messages: ${head}`;
  }
}

const SUMMARIZE_SYSTEM_PROMPT =
  "Summarize the conversation in third person, faithfully and compactly. No new facts";

export class OpenAISummarizer implements Summarizer {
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

  async summarize(messages: Message[]): Promise<string> {
    const transcript = messages.map((m) => `${m.role}: ${m.content}`).join("\n");
    let attempt = 0;
    for (;;) {
      let res: Response;
      try {
        res = await fetch(openAICompatibleUrl(this.baseUrl, "/chat/completions"), {
          method: "POST",
          headers: {
            authorization: "Bearer " + this.apiKey,
            "content-type": "application/json",
          },
          body: JSON.stringify({
            model: this.model,
            messages: [
              { role: "system", content: SUMMARIZE_SYSTEM_PROMPT },
              { role: "user", content: transcript },
            ],
          }),
        });
      } catch (error) {
        if (attempt < this.maxRetries) {
          await waitBeforeRetry(null, attempt);
          attempt += 1;
          continue;
        }
        throw new Error(
          "summarize network error (" + this.name + "/" + this.model + "): " +
            (error instanceof Error ? error.message : String(error)),
        );
      }
      if (isRetryableStatus(res.status) && attempt < this.maxRetries) {
        await waitBeforeRetry(res, attempt);
        attempt += 1;
        continue;
      }
      if (res.status === 429) {
        throw new Error(
          "summarize rate limited (" + this.name + "/" + this.model + "): " +
            (await responseDetail(res)),
        );
      }
      if (!res.ok) {
        throw new Error(
          "summarize failed (" + this.name + "/" + this.model + "): " +
            res.status + " " + (await responseDetail(res)),
        );
      }
      const json = (await res.json()) as {
        choices?: Array<{ message?: { content?: string } }>;
      };
      const content = json.choices?.[0]?.message?.content;
      if (typeof content !== "string" || content.trim().length === 0) {
        throw new Error("summarize returned empty content (" + this.name + "/" + this.model + ")");
      }
      return content;
    }
  }
}

export function makeSummarizer(): Summarizer {
  const kind = (process.env.SUMMARIZER || "mock").trim().toLowerCase();
  if (kind === "mock") return new MockSummarizer();
  const settings = chatProviderSettings(kind, "summary");
  if (!settings) throw new Error("unsupported SUMMARIZER: " + kind);
  return new OpenAISummarizer(
    settings.kind,
    settings.apiKey,
    settings.baseUrl,
    settings.model,
    settings.apiKeyEnv,
  );
}
