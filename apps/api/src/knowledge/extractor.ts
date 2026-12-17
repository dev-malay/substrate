import type { ExtractionResult } from "./types.js";
import type { Entity, Relationship } from "../raft/types.js";
import {
  chatProviderSettings,
  isRetryableStatus,
  openAICompatibleUrl,
  responseDetail,
  waitBeforeRetry,
} from "../openaiCompatible.js";

export interface KnowledgeExtractor {
  readonly name: string;
  readonly model: string;
  extract(text: string): Promise<ExtractionResult>;
}

const PATTERNS: Array<{ sep: string; rel: string; objectType: string }> = [
  { sep: " works at ", rel: "works_at", objectType: "Organization" },
  { sep: " knows ", rel: "knows", objectType: "Person" },
  { sep: " likes ", rel: "likes", objectType: "Thing" },
  { sep: " lives in ", rel: "lives_in", objectType: "Place" },
];

function pushUnique(list: Entity[], e: Entity) {
  if (!list.some((x) => x.name === e.name)) list.push(e);
}

export class MockKnowledgeExtractor implements KnowledgeExtractor {
  readonly name = "mock";
  readonly model = "mock";

  async extract(text: string): Promise<ExtractionResult> {
    const entities: Entity[] = [];
    const relationships: Relationship[] = [];
    const sentences = text.split(/[.!?]+/).map((s) => s.trim()).filter(Boolean);
    for (const sentence of sentences) {
      for (const p of PATTERNS) {
        const idx = sentence.indexOf(p.sep);
        if (idx < 0) continue;
        const subject = sentence.slice(0, idx).trim();
        const object = sentence.slice(idx + p.sep.length).trim();
        if (!subject || !object) continue;
        pushUnique(entities, { name: subject, entity_type: "Person", attributes: {} });
        pushUnique(entities, { name: object, entity_type: p.objectType, attributes: {} });
        relationships.push({ from: subject, to: object, relationship_type: p.rel });
      }
    }
    return { entities, relationships };
  }
}

const SYSTEM_PROMPT = [
  "Extract named entities and typed relationships as JSON only.",
  'Entity types: Person, Organization, Place, Concept, Event, Other.',
  "Use snake_case relationship types.",
  'Shape: {"entities":[{"name":"","entity_type":"","attributes":{}}],"relationships":[{"from":"","to":"","relationship_type":""}]}'
].join(" ");

function parseExtraction(content: string): ExtractionResult {
  const trimmed = content.trim();
  const fenced = trimmed.match(/^```(?:json)?\s*([\s\S]*?)\s*```$/i);
  const candidate = fenced ? fenced[1]! : trimmed;
  const start = candidate.indexOf("{");
  const end = candidate.lastIndexOf("}");
  const body = start >= 0 && end > start ? candidate.slice(start, end + 1) : candidate;
  const parsed = JSON.parse(body) as Partial<ExtractionResult>;
  return {
    entities: Array.isArray(parsed.entities) ? parsed.entities : [],
    relationships: Array.isArray(parsed.relationships) ? parsed.relationships : [],
  };
}

export class OpenAIKnowledgeExtractor implements KnowledgeExtractor {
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

  async extract(text: string): Promise<ExtractionResult> {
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
            temperature: 0.0,
            response_format: { type: "json_object" },
            messages: [
              { role: "system", content: SYSTEM_PROMPT },
              { role: "user", content: text },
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
          "extraction network error (" + this.name + "/" + this.model + "): " +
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
          "extraction rate limited (" + this.name + "/" + this.model + "): " +
            (await responseDetail(res)),
        );
      }
      if (!res.ok) {
        throw new Error(
          "extraction failed (" + this.name + "/" + this.model + "): " +
            res.status + " " + (await responseDetail(res)),
        );
      }
      const json = (await res.json()) as {
        choices?: Array<{ message?: { content?: string } }>;
      };
      const content = json.choices?.[0]?.message?.content;
      if (typeof content !== "string" || content.trim().length === 0) {
        throw new Error("extraction returned empty content (" + this.name + "/" + this.model + ")");
      }
      return parseExtraction(content);
    }
  }
}

export function makeKnowledgeExtractor(): KnowledgeExtractor {
  const kind = (process.env.KNOWLEDGE_EXTRACTOR || "mock").trim().toLowerCase();
  if (kind === "mock") return new MockKnowledgeExtractor();
  const settings = chatProviderSettings(kind, "knowledge");
  if (!settings) throw new Error("unsupported KNOWLEDGE_EXTRACTOR: " + kind);
  return new OpenAIKnowledgeExtractor(
    settings.kind,
    settings.apiKey,
    settings.baseUrl,
    settings.model,
    settings.apiKeyEnv,
  );
}
