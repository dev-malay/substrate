"use client";

import { formatDuration, formatScore, shortId } from "../format";
import type { ChatData, Tone } from "../types";
import { toneClass } from "./DataViews";
import { Icon, type IconName } from "./icons";

type ResultInsight = {
  tone: Tone;
  icon: IconName;
  text: string;
};

function count(value: number, singular: string, plural: string): string {
  return `${value} ${value === 1 ? singular : plural}`;
}

function describe(data: ChatData): ResultInsight | null {
  switch (data.kind) {
    case "chat": {
      if (data.compare) {
        const plainTime =
          data.plainDurationMs !== undefined
            ? formatDuration(data.plainDurationMs)
            : "an unknown time";
        return {
          tone: "blue",
          icon: "layers",
          text: `Same question, two answers. With memory took ${formatDuration(
            data.durationMs,
          )}; without took ${plainTime}.`,
        };
      }
      const context =
        data.memoriesUsed > 0
          ? `${count(data.memoriesUsed, "memory", "memories")} and ${count(
              data.contextLines.facts,
              "fact",
              "facts",
            )} from Substrate were added to the prompt.`
          : "No stored memories matched this question, so the model answered from recent turns and core facts.";
      const stored = data.replyStored
        ? "This turn is stored for next time."
        : "The assistant reply was not stored.";
      return { tone: "green", icon: "sparkles", text: `${context} ${stored}` };
    }

    case "fact":
      return {
        tone: "green",
        icon: "check",
        text: "Pinned as a core fact. It will be included in every assembled context.",
      };

    case "search": {
      if (data.results.length === 0) {
        return {
          tone: "amber",
          icon: "search",
          text: `No memories matched "${data.query}". Teach a fact first, then search again.`,
        };
      }
      const top = data.results[0];
      return {
        tone: "violet",
        icon: "search",
        text: `${count(data.results.length, "memory", "memories")} matched "${
          data.query
        }".${top ? ` Top score ${formatScore(top.score)}.` : ""}`,
      };
    }

    case "context": {
      const parsed = data.parsed;
      return {
        tone: "green",
        icon: "layers",
        text: `The model prompt has ${count(parsed.facts.length, "fact", "facts")}, ${count(
          parsed.memories.length,
          "memory",
          "memories",
        )}, and ${count(parsed.recent.length, "recent turn", "recent turns")}, about ${
          parsed.approxTokens
        } tokens.`,
      };
    }

    case "graph": {
      if (data.graph.entities.length === 0) {
        return {
          tone: "amber",
          icon: "graph",
          text:
            data.scope === "global"
              ? "Global memory is empty. Share a session with extracted entities, then look again."
              : "No entities yet. Extraction runs in the background after messages are written.",
        };
      }
      const conflicts =
        data.conflictCount && data.conflictCount > 0
          ? ` ${count(data.conflictCount, "conflict needs", "conflicts need")} review.`
          : "";
      return {
        tone: "violet",
        icon: "graph",
        text: `${count(data.graph.entities.length, "entity", "entities")} and ${count(
          data.graph.edges.length,
          "relationship",
          "relationships",
        )} in the ${data.scope} graph.${conflicts}`,
      };
    }

    case "entity":
      return {
        tone: data.related.length > 0 ? "violet" : "neutral",
        icon: "graph",
        text: `${data.name} has ${count(
          data.related.length,
          "direct relationship",
          "direct relationships",
        )} in the ${data.scope} graph.`,
      };

    case "path":
      return data.path.length === 0
        ? {
            tone: "amber",
            icon: "link",
            text: `No directed path from ${data.from} to ${data.to} in the ${data.scope} graph.`,
          }
        : {
            tone: "green",
            icon: "link",
            text: `Found a ${data.path.length}-hop path from ${data.from} to ${data.to}.`,
          };

    case "sources":
      return data.sources.length === 0
        ? {
            tone: "neutral",
            icon: "globe",
            text: `No shared sessions have contributed evidence for ${data.entity} yet.`,
          }
        : {
            tone: "violet",
            icon: "globe",
            text: `${count(data.sources.length, "session", "sessions")} contributed evidence for ${
              data.entity
            }.`,
          };

    case "conflicts":
      return data.conflicts.length === 0
        ? {
            tone: "green",
            icon: "check",
            text: "No conflicting relationships in global memory.",
          }
        : {
            tone: "amber",
            icon: "alert",
            text: `${count(
              data.conflicts.length,
              "relationship conflict",
              "relationship conflicts",
            )} in global memory.`,
          };

    case "feedback":
      return {
        tone: data.signal === "positive" ? "green" : "amber",
        icon: "brain",
        text: `${data.signal === "positive" ? "Positive" : "Negative"} feedback moved the retrieval score from ${formatScore(
          data.before,
        )} to ${formatScore(data.after)} across ${count(data.count, "signal", "signals")}.`,
      };

    case "decision":
      return {
        tone: "blue",
        icon: "brain",
        text: `Decision "${data.choice}" is ${data.status} at ${Math.round(
          data.confidence * 100,
        )}% confidence with ${count(data.linkedMemories, "linked memory", "linked memories")}.`,
      };

    case "action":
      return {
        tone: "blue",
        icon: "pulse",
        text: `Attached a ${data.actionKind} action to decision ${shortId(
          data.decisionId,
          8,
        )}.`,
      };

    case "outcome":
      return {
        tone: data.success ? "green" : "red",
        icon: data.success ? "check" : "alert",
        text: `${data.success ? "Success" : "Failure"} reweighted ${count(
          data.reweighted,
          "memory",
          "memories",
        )}.${typeof data.profit === "number" ? ` Profit ${data.profit}.` : ""}`,
      };

    case "decisions":
      return {
        tone: "blue",
        icon: "brain",
        text: `${count(data.decisions.length, "decision", "decisions")} recorded. ${count(
          data.reliability.length,
          "memory has",
          "memories have",
        )} outcome stats.`,
      };

    case "reliability":
      return {
        tone: "violet",
        icon: "pulse",
        text: `${count(data.reliability.length, "memory has", "memories have")} outcome stats across ${count(
          data.decisions.length,
          "decision",
          "decisions",
        )}.`,
      };

    case "summary": {
      if (data.status === "not_enough") {
        return {
          tone: "amber",
          icon: "layers",
          text: `The session has ${count(
            data.messageCount,
            "message",
            "messages",
          )}; consolidation needs more than ${data.threshold}.`,
        };
      }
      if (data.status === "timeout") {
        return {
          tone: "amber",
          icon: "layers",
          text: `The summarizer is still working. ${count(
            data.messageCount,
            "message",
            "messages",
          )} are in this session.`,
        };
      }
      return {
        tone: "green",
        icon: "layers",
        text: `${data.status === "created" ? "A new summary covers" : "A summary already covers"} ${count(
          data.messageCount,
          "message",
          "messages",
        )}.`,
      };
    }

    case "summaries":
      return {
        tone: "green",
        icon: "layers",
        text: `${count(data.summaries.length, "summary covers", "summaries cover")} ${count(
          data.messageCount,
          "message",
          "messages",
        )}.`,
      };

    case "checkpoint":
      return {
        tone: "blue",
        icon: "history",
        text: `Checkpoint "${data.checkpoint.name}" saved at Raft index ${data.checkpoint.at_index}.`,
      };

    case "checkpoints":
      return {
        tone: data.checkpoints.length > 0 ? "blue" : "neutral",
        icon: "history",
        text:
          data.checkpoints.length > 0
            ? `${count(data.checkpoints.length, "checkpoint", "checkpoints")} saved.`
            : "No checkpoints yet. Create one to pin a point in the Raft log.",
      };

    case "state":
      return {
        tone: "blue",
        icon: "history",
        text: `Reconstructed the session at ${data.label}.`,
      };

    case "diff":
      return {
        tone: "blue",
        icon: "history",
        text: `Compared session state at index ${data.from} and ${data.to}.`,
      };

    case "history":
      return {
        tone: "blue",
        icon: "history",
        text: `${count(data.entries.length, "history entry", "history entries")}. Last Raft index ${
          data.lastIndex
        }.`,
      };

    case "replication":
      return {
        tone: data.verified ? "green" : "amber",
        icon: "server",
        text: `${data.verified ? "Verified" : "Not verified"}. Checked ${count(
          data.rows.length,
          "node",
          "nodes",
        )} with ${count(data.hops.length, "redirect hop", "redirect hops")}.`,
      };

    case "logs":
      return {
        tone: "neutral",
        icon: "file",
        text: `${count(data.entries.length, "log line", "log lines")} from ${count(
          new Set(data.entries.map((entry) => entry.node)).size,
          "node",
          "nodes",
        )}.`,
      };

    case "visibility":
    case "metrics":
    case "info":
    case "cluster":
    case "help":
    case "session":
      return null;

    default: {
      const exhaustive: never = data;
      void exhaustive;
      return null;
    }
  }
}

export function ResultSummary({ data }: { data: ChatData }) {
  const insight = describe(data);
  if (!insight) return null;
  return (
    <div className={`pg-result-lead ${toneClass(insight.tone)}`}>
      <span className="pg-result-lead-icon">
        <Icon name={insight.icon} size={16} />
      </span>
      <p>{insight.text}</p>
    </div>
  );
}
