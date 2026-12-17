import { getRaftNode } from "../cluster.js";
import { sessionAgents, visibility } from "../raft/stateMachine.js";
import { applyExtraction, isProcessed } from "./graph.js";
import { mergeWithAgent } from "./global.js";
import type { KnowledgeExtractor } from "./extractor.js";
import type { KnowledgeJob } from "./types.js";
import { metrics } from "../metrics.js";

const queue: KnowledgeJob[] = [];
let maxSize = 500;
let started = false;

export function tryEnqueueKnowledge(job: KnowledgeJob): boolean {
  if (queue.length >= maxSize) return false;
  queue.push(job);
  return true;
}

async function runLoop(extractor: KnowledgeExtractor) {
  for (;;) {
    const job = queue.shift();
    if (!job) {
      await new Promise((r) => setTimeout(r, 25));
      continue;
    }
    const node = getRaftNode();
    if (node && node.role !== "leader") continue;
    if (isProcessed(job.sessionId, job.messageId)) continue;
    try {
      const t0 = Date.now();
      const result = await extractor.extract(job.text);
      metrics.knowledgeDuration.observe({ model: extractor.name }, (Date.now() - t0) / 1000);
      metrics.knowledgeEntities.inc({}, result.entities.length);
      metrics.knowledgeRelationships.inc({}, result.relationships.length);
      metrics.knowledgeQueueSize.set(queue.length);
      // metrics.knowledgeExtractions.inc();
      if (node) {
        try {
          await node.clientWrite({
            kind: "AddKnowledge",
            session_id: job.sessionId,
            message_id: job.messageId,
            entities: result.entities,
            relationships: result.relationships,
          });
        } catch {
          //leader changed, followers converge on next write 
        }
      } else {
        applyExtraction(job.sessionId, job.messageId, result.entities, result.relationships);
        if (visibility.get(job.sessionId) === "Shared") {
          mergeWithAgent(
            job.sessionId,
            sessionAgents.get(job.sessionId),
            0,
            result.entities,
            result.relationships,
          );
        }
      }
    } catch (error) {
      // extraction failure never blocks the queue
      console.error("extraction failed:", error instanceof Error ? error.message : String(error));
    }
  }
}

export function startKnowledgeWorkers(
  extractor: KnowledgeExtractor,
  concurrency = 4,
  channelSize = 500
) {
  maxSize = channelSize;
  if (started) return;
  started = true;
  for (let i = 0; i < Math.max(1, concurrency); i++) {
    void runLoop(extractor);
  }
}
