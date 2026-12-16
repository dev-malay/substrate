import type { Metadata } from "next";
import Link from "next/link";
import { AlertIcon } from "../../components/icons";

export const metadata: Metadata = {
  title: "Core",
  description:
    "A complete map of Substrate: sessions, embeddings, context assembly, adaptive retrieval, knowledge graphs, consolidation, history, the Outcome Verification Layer, Raft consensus, and operations.",
};

type Capability = {
  title: string;
  tag: string;
  what: string;
  purpose: string;
};

type CoreGroup = {
  id: string;
  num: string;
  title: string;
  lede: string;
  caps: Capability[];
};

const groups: CoreGroup[] = [
  {
    id: "sessions",
    num: "01",
    title: "Sessions & working memory",
    lede: "A session is the isolation boundary for everything Substrate remembers. Writes stay cheap and ordered, while the working set stays bounded without breaking conversation pairs.",
    caps: [
      {
        title: "Sessions",
        tag: "POST /sessions",
        what: "Creates a UUID session and accepts an optional agent_id. Messages, facts, vectors, graph edges, scores, summaries, checkpoints, and OVL decisions are all scoped to that id.",
        purpose:
          "One clean namespace per conversation, task, or agent thread — no cross-session recall leaks.",
      },
      {
        title: "Messages",
        tag: "POST /sessions/:id/messages",
        what: "Accepts a user, assistant, or system message with trimmed content, a timestamp, and an optional caller-supplied id. Missing role or content returns 422. Unknown sessions are created on first write.",
        purpose:
          "A minimal transcript endpoint that returns 204 immediately and never waits on an embedding model.",
      },
      {
        title: "Pair-safe trimming",
        tag: "SHORT_TERM_COUNT=20",
        what: "The recent window is capped at 20 messages. When token-budget trimming removes the head, a user and assistant turn are dropped together whenever they lead the list.",
        purpose:
          "Keeps context coherent as threads grow — an assistant reply is never orphaned from the prompt it answered.",
      },
      {
        title: "Core facts",
        tag: "PUT /sessions/:id/core-memory",
        what: "Pins a fact that is exempt from every trim. Empty facts return 400. Pinned facts always render first in assembled context as Fact: lines.",
        purpose:
          "Durable invariants — names, policies, preferences — that must never be crowded out by vector recall.",
      },
      {
        title: "Delete session",
        tag: "DELETE /sessions/:id",
        what: "Always returns 204. Single mode removes the session record, messages, core facts, and vectors; process-wide graph, provenance, summaries, scores, checkpoints, and OVL records persist until restart. Cluster mode applies DeleteSession through the state machine, which prunes all of those stores.",
        purpose:
          "An idempotent reset and a clean boundary for forgetting a session or honoring a deletion request.",
      },
      {
        title: "Query records",
        tag: "TTL 300s",
        what: "Every context assembly stores a query record containing the query, recalled memory ids, ranks, retrieval scores, and a 300-second expiry.",
        purpose:
          "The join key that lets later feedback or real outcomes teach exactly the memories that were shown.",
      },
    ],
  },
  {
    id: "embeddings",
    num: "02",
    title: "Ingestion & embeddings",
    lede: "Message writes are decoupled from embedding work. The API stays fast, resource use stays bounded, and a searchable vector index fills in the background.",
    caps: [
      {
        title: "Provider abstraction",
        tag: "EMBEDDING_PROVIDER",
        what: "One EmbeddingProvider interface backs both mock and OpenAI embeddings. Switching providers changes an environment variable, not route logic.",
        purpose:
          "Run entirely offline for development, then move to semantic embeddings without changing the memory model.",
      },
      {
        title: "Mock embeddings",
        tag: "default · free",
        what: "Builds a deterministic 1536-dimensional vector from character codes, normalized for cosine similarity. It is lexical, not semantic, and costs nothing.",
        purpose:
          "Fast, reproducible demos, tests, snapshots, and benchmarks with no network or API key.",
      },
      {
        title: "OpenAI embeddings",
        tag: "text-embedding-3-small",
        what: "Calls /v1/embeddings with up to three retries on 429 and capped exponential backoff. OPENAI_API_KEY is required; OPENAI_BASE_URL supports compatible gateways.",
        purpose:
          "Production-quality semantic recall without hard-coding a single vendor endpoint.",
      },
      {
        title: "Accept, then embed",
        tag: "202-free writes",
        what: "Message writes return 204 before the vector exists. Jobs move from pending to processing, completed, or failed while the HTTP response is already gone.",
        purpose:
          "Write latency never tracks embedding latency, so the agent-facing path stays predictable.",
      },
      {
        title: "Bounded worker pool",
        tag: "queue 1000 · pool 10",
        what: "A bounded channel feeds a configurable pool. A full queue returns 503; duplicate or removed messages are skipped; a failed embedding is marked without creating a vector.",
        purpose:
          "Backpressure instead of unbounded memory growth when the embedding provider slows down.",
      },
      {
        title: "Session-scoped vectors",
        tag: "cosine · top_k",
        what: "The vector index stores message id, text, and vector, computes cosine similarity, ranks per session, enforces one dimension, and skips repeated ids.",
        purpose:
          "Fast, isolated recall with no cross-session contamination and replay-safe inserts.",
      },
    ],
  },
  {
    id: "context",
    num: "03",
    title: "Context assembly & retrieval",
    lede: "Context is assembled under a hard token budget, in a deliberate order. Retrieval widens its candidate pool before it narrows, so learned scores have something to work with.",
    caps: [
      {
        title: "Budgeted assembly",
        tag: "GET /sessions/:id/context",
        what: "Builds a context string from core facts, long-term vector hits, and recent turns inside max_tokens, then returns it with a fresh query_id.",
        purpose:
          "A single, model-ready prompt that cannot overflow the context window.",
      },
      {
        title: "Facts-first ordering",
        tag: "Fact → Memory → recent",
        what: "Pinned facts are counted and placed first. Long-term Memory lines fill what remains, and recent user/assistant/system turns complete the prompt.",
        purpose:
          "Non-negotiable instructions win the budget before anything retrieved or conversational.",
      },
      {
        title: "Automatic query selection",
        tag: "last user turn",
        what: "The assembler uses the most recent user message as the retrieval query. If none exists, it falls back to the last message; with no messages, facts alone are returned.",
        purpose:
          "Recall without asking the caller to construct a separate search query.",
      },
      {
        title: "Widened candidates",
        tag: "top_k × 2",
        what: "Vector lookup first fetches long_term_top_k multiplied by RETRIEVAL_CANDIDATE_MULTIPLIER, giving the reranker a wider pool than the final pack.",
        purpose:
          "Learned scores can promote a memory that raw similarity ranked just outside the top slice.",
      },
      {
        title: "Learned rerank",
        tag: "α blend",
        what: "Candidate similarities are min-max normalized, blended with normalized learned scores weighted by RETRIEVAL_FEEDBACK_WEIGHT, then sorted by the final score.",
        purpose:
          "Past outcomes influence ordering without discarding the current query's similarity signal.",
      },
      {
        title: "Threshold + top_k",
        tag: "0.7 · 10",
        what: "After reranking, hits below similarity_threshold are removed and the survivors are sliced to long_term_top_k. The threshold applies to raw cosine similarity.",
        purpose:
          "A precision gate on weak matches, separate from the learned ranking signal.",
      },
      {
        title: "Standalone search",
        tag: "POST /sessions/:id/search",
        what: "Embeds a query, returns ranked hits as memory_id, text, and score. Empty queries and top_k below 1 return 400.",
        purpose:
          "Inspect exactly what the vector store would return, without assembling a prompt.",
      },
      {
        title: "Token accounting",
        tag: "≈ chars / 4",
        what: "A provider-agnostic counter estimates tokens as one per four characters, with a minimum of one per line.",
        purpose:
          "Conservative budgeting without a model-specific tokenizer dependency.",
      },
    ],
  },
  {
    id: "adaptive",
    num: "04",
    title: "Adaptive retrieval & feedback",
    lede: "Retrieval is a loop, not a one-shot nearest-neighbor query. Substrate records what was recalled, then moves those memories toward or away from future context based on what happened.",
    caps: [
      {
        title: "Explicit memory feedback",
        tag: "memory_feedback[]",
        what: "POST feedback can name individual memories with positive or negative signals. Each memory gets reward +1 or −1 and an EMA update.",
        purpose:
          "Precise credit assignment when an agent knows which retrieved line helped or hurt.",
      },
      {
        title: "Set-credit feedback",
        tag: "outcome · 0.2",
        what: "With no explicit list, every memory in the query record receives the outcome signal scaled by RETRIEVAL_SET_CREDIT_FACTOR (0.2).",
        purpose:
          "A low-effort loop for agents that only know whether the overall answer succeeded.",
      },
      {
        title: "EMA scoring",
        tag: "next = old + α(reward − old)",
        what: "Each memory holds a per-session learned score. The default learning rate is 0.1 and positive or negative rewards pull the score toward +1 or −1.",
        purpose:
          "Stable, incremental learning that can recover from a bad early signal instead of flipping permanently.",
      },
      {
        title: "Rerank integration",
        tag: "learned weight 1.0",
        what: "The adaptive score store feeds the context assembler's reranker. Positive memories rise, negative memories fall, and both still need to clear the similarity threshold.",
        purpose:
          "Turns feedback into better next-context membership, not just a dashboard number.",
      },
      {
        title: "Query TTL",
        tag: "300s",
        what: "Feedback is accepted only while its query record exists. An unknown or expired query_id returns applied 0 with a status message.",
        purpose:
          "Bounds retrieval bookkeeping and prevents stale feedback from attaching to the wrong recall.",
      },
      {
        title: "Embedding cache",
        tag: "hit · miss metrics",
        what: "Query embeddings are cached per provider and reused for repeated text. Cache hits and misses are exported as Prometheus counters.",
        purpose:
          "Avoids re-paying for duplicate queries during reranks, retries, and agent loops.",
      },
    ],
  },
  {
    id: "knowledge",
    num: "05",
    title: "Knowledge graph",
    lede: "Messages are also raw material for structure. Background workers extract typed entities and relationships into a per-session graph, without slowing the write path.",
    caps: [
      {
        title: "Background extraction",
        tag: "knowledge workers",
        what: "Every accepted message is queued for extraction. A bounded worker pool processes it independently of embedding and context assembly.",
        purpose:
          "Structured knowledge accumulates automatically as a conversation unfolds.",
      },
      {
        title: "Two extractor modes",
        tag: "mock · openai",
        what: "The mock extractor recognizes works at, knows, likes, and lives in patterns. The OpenAI extractor requests strict JSON entities and snake_case relationships at temperature 0.",
        purpose:
          "A dependency-free demo path and a semantic production path behind the same interface.",
      },
      {
        title: "Entities & typed edges",
        tag: "Person · Organization · Place",
        what: "The graph stores named entities with types and attributes plus directed relationship edges such as works_at, likes, knows, and lives_in.",
        purpose:
          "Facts an agent can traverse, not just lines it can similarity-match.",
      },
      {
        title: "Deduplication",
        tag: "processed ids",
        what: "Entity names and relationship triples are unique per session. Processed message ids prevent the same extraction from being applied twice.",
        purpose:
          "A clean graph under retries, replays, and repeated messages.",
      },
      {
        title: "Neighbors & paths",
        tag: "GET …/knowledge",
        what: "Read all entities and edges, list incoming and outgoing neighbors for one entity, or run a breadth-first shortest path between two entities.",
        purpose:
          "Multi-hop answers such as which person connects a company to a place.",
      },
      {
        title: "JSON or DOT export",
        tag: "?format=dot",
        what: "Exports the session graph as JSON by default or Graphviz DOT with the matching content type.",
        purpose:
          "Drop the graph into a visualization, audit, or downstream graph system.",
      },
    ],
  },
  {
    id: "global",
    num: "06",
    title: "Shared global memory",
    lede: "A private session becomes shared knowledge with one visibility switch. Shared graphs merge into a global view with provenance, so every agent can benefit without losing the source.",
    caps: [
      {
        title: "Shared or private",
        tag: "PUT …/visibility",
        what: "Sets a session to Shared or Private. Any other value returns 400. Sharing an already-populated session merges its existing graph immediately.",
        purpose:
          "A simple, explicit consent boundary for moving from personal to collective memory.",
      },
      {
        title: "Merge on share",
        tag: "last-write-wins",
        what: "Entities merge by name, attributes and types advance by log index, and duplicate relationship triples are collapsed into one edge with many sources.",
        purpose:
          "A global graph that grows without accumulating duplicate nodes or conflicting copies.",
      },
      {
        title: "Live shared writes",
        tag: "AddKnowledge",
        what: "Once a session is shared, every newly extracted entity and edge also merges into the global graph as the replicated command applies.",
        purpose:
          "Shared memory stays current without a separate export or sync job.",
      },
      {
        title: "Provenance",
        tag: "GET …/sources",
        what: "Each global entity records which sessions contributed it. The sources endpoint lists those session ids; agents can also be tracked per session.",
        purpose:
          "Every shared claim remains attributable and auditable.",
      },
      {
        title: "Global queries",
        tag: "entities · paths · export",
        what: "Browse the merged entities and edges, inspect neighbors, run a global shortest path, or export the entire graph as JSON or DOT.",
        purpose:
          "One readable knowledge surface across every shared session.",
      },
      {
        title: "Conflict scan",
        tag: "GET …/conflicts",
        what: "Scans merged edges for a source and relationship pair that points at more than one target. In this build the response fields are malformed because the key split uses an empty separator; treat the route as experimental.",
        purpose:
          "Surfaces disagreement instead of silently overwriting one agent's knowledge with another's.",
      },
      {
        title: "Source-aware pruning",
        tag: "cluster delete → prune",
        what: "When a cluster DeleteSession is applied, the session's provenance is removed. A global node or edge disappears only when its final source session is gone. Single-mode delete does not prune global memory until the process restarts.",
        purpose:
          "Deletion is real, while knowledge that other agents still support survives.",
      },
    ],
  },
  {
    id: "consolidation",
    num: "07",
    title: "Consolidation & summaries",
    lede: "Long conversations eventually overflow any recent-message window. Consolidation compresses the old head into a stored summary and removes the consumed turns from the working set.",
    caps: [
      {
        title: "Threshold trigger",
        tag: "> 50 messages",
        what: "After every accepted message, the session is checked. When its message count is strictly greater than CONSOLIDATION_THRESHOLD, a consolidation job is enqueued.",
        purpose:
          "Bounded working memory without an external cron or manual housekeeping.",
      },
      {
        title: "Target window",
        tag: "keep newest 20",
        what: "The job summarizes everything before the newest CONSOLIDATION_TARGET_WINDOW messages, then removes the consumed messages from short-term memory.",
        purpose:
          "The recent conversational flow stays intact while older bulk is compressed.",
      },
      {
        title: "Manual consolidation",
        tag: "POST …/consolidate",
        what: "Enqueues a session explicitly and returns 202. A full queue returns 503; followers redirect to the leader in cluster mode.",
        purpose:
          "Operators and agents can compact before a long run instead of waiting for the threshold.",
      },
      {
        title: "Summarizer providers",
        tag: "mock · openai",
        what: "The mock summarizer records the first five consumed messages, truncated. The OpenAI summarizer uses gpt-4o-mini without a temperature override (provider default) and retries 429s with capped backoff.",
        purpose:
          "Useful offline test summaries now, faithful production summaries later.",
      },
      {
        title: "Summary records",
        tag: "GET …/summaries",
        what: "Each stored summary includes its id, text, creation index, consumed message ids, consumed count, model, and prompt version.",
        purpose:
          "Compressed history remains inspectable and attributable to the model that produced it.",
      },
      {
        title: "Working-set effect",
        tag: "vectors remain",
        what: "Consumed messages leave the recent window but their vectors stay searchable. Summaries are returned by the summaries endpoint; they are not automatically injected into assembled context.",
        purpose:
          "A smaller recent window without losing long-term recall — and no hidden prompt content.",
      },
      {
        title: "Leader-applied",
        tag: "ApplySummary",
        what: "In cluster mode the summary is a replicated command. Every node stores the same summary and removes the same consumed messages at the same log index.",
        purpose:
          "Consolidation is deterministic across replicas, not a leader-only side effect.",
      },
    ],
  },
  {
    id: "history",
    num: "08",
    title: "History & time travel",
    lede: "In cluster mode the Raft log is a time machine. Substrate can rebuild a session's complete state at an index, a named checkpoint, or a timestamp.",
    caps: [
      {
        title: "Cluster-only by design",
        tag: "501 in single mode",
        what: "History endpoints require a running Raft node. Without NODE_ID they return 501, because single mode has no durable log to reconstruct from.",
        purpose:
          "No false promise of history where no persisted command log exists.",
      },
      {
        title: "As-of index",
        tag: "GET …/at?index=N",
        what: "Reconstructs messages, facts, entities, relationships, summaries, and the effective index at any retained log position.",
        purpose:
          "Inspect exactly what an agent knew at a prior moment.",
      },
      {
        title: "As-of timestamp",
        tag: "?at=ISO-8601",
        what: "Resolves a timestamp to the last message at or before that time, then reconstructs that state. Unknown timestamps return 404.",
        purpose:
          "Answer 'what did this agent know on Tuesday at 14:00?' without knowing log indexes.",
      },
      {
        title: "Named checkpoints",
        tag: "GET/POST …/checkpoints",
        what: "Creates a named point at a chosen index or the current commit index. Creating an existing name is idempotent; resolve a checkpoint by name in the at endpoint.",
        purpose:
          "Human-friendly milestones for audits, regressions, and incident reviews.",
      },
      {
        title: "State diffs",
        tag: "GET …/diff?from&to",
        what: "Reconstructs two indexes and reports added and removed entities, relationships, facts, and summaries plus the message-count delta.",
        purpose:
          "See exactly what a conversation or extraction changed between two moments.",
      },
      {
        title: "Session log",
        tag: "GET …/history",
        what: "Lists committed log entries for a session with index, command kind, and session id, skipping NoOp entries.",
        purpose:
          "Find a meaningful index before requesting a reconstruction.",
      },
      {
        title: "Retention floor",
        tag: "410 outside window",
        what: "Log entries below the oldest retained snapshot are purged. A request older than that floor returns 410 with an outside-retention error.",
        purpose:
          "Bounded disk use with an explicit, honest failure instead of a silently wrong state.",
      },
      {
        title: "Safe reconstruction",
        tag: "temporary sandbox",
        what: "Reconstruction saves live stores, suspends side effects, replays snapshot plus log into a clean state, captures the session result, then restores live memory.",
        purpose:
          "Time travel cannot mutate current sessions or duplicate embeddings.",
      },
    ],
  },
  {
    id: "ovl",
    num: "09",
    title: "Outcome Verification Layer",
    lede: "The OVL closes the loop between retrieval and reality. Decisions remember which memories informed them; outcomes reweight those memories based on whether the decision worked.",
    caps: [
      {
        title: "Decision records",
        tag: "POST …/decisions",
        what: "Records a choice with confidence, optional agent id, optional context, and a query_id. It captures the query record's memory ids and starts in open status. Returns 201 with a decision_id.",
        purpose:
          "An auditable link from the context that was shown to the action that followed.",
      },
      {
        title: "Action trail",
        tag: "POST …/decisions/:id/actions",
        what: "Attaches an executed action with kind, detail, and timestamp. A decision moves from open to acted.",
        purpose:
          "Separates 'we decided' from 'we did', which matters when judging an outcome later.",
      },
      {
        title: "Outcome record",
        tag: "POST …/decisions/:id/outcome",
        what: "Stores success, optional profit, metric values, and a note. Exactly one outcome is allowed; the decision closes. Missing success returns 422.",
        purpose:
          "Ground truth for the loop — not another model's opinion of whether the answer was good.",
      },
      {
        title: "Outcome reweighting",
        tag: "{ ok, reweighted }",
        what: "On outcome, every memory id captured from the decision's query record receives a reward of +1 or −1 through the same EMA used by feedback.",
        purpose:
          "Real results move future retrieval without a separate labeling pipeline.",
      },
      {
        title: "Memory reliability",
        tag: "GET …/reliability",
        what: "Aggregates per-memory wins, totals, and a 0–1 reliability rate, scoped to the session.",
        purpose:
          "Identify which retrieved memories repeatedly appear in successful decisions.",
      },
      {
        title: "Choice & agent stats",
        tag: "GET …/outcome-stats",
        what: "Aggregates win rates by decision choice and by agent id across the process, alongside decision counts.",
        purpose:
          "Compare strategies and agents on outcomes, not on confidence.",
      },
      {
        title: "Replicated ledger",
        tag: "RecordDecision · AttachAction · RecordOutcome",
        what: "Decisions, actions, and outcomes replicate through Raft and are included in snapshots, so every node shares one history.",
        purpose:
          "A durable, cluster-wide record of what was chosen, done, and learned.",
      },
    ],
  },
  {
    id: "raft",
    num: "10",
    title: "Raft consensus & cluster operations",
    lede: "Substrate implements its own Raft core. Memory writes become replicated commands, majority commit, and apply deterministically on every node behind a persistent SQLite log.",
    caps: [
      {
        title: "Mode switch",
        tag: "NODE_ID",
        what: "Without NODE_ID, writes apply directly to in-memory stores. With NODE_ID set, the process starts a Raft node and routes memory writes through clientWrite.",
        purpose:
          "Instant local development with the same code path that powers a cluster.",
      },
      {
        title: "Elections & heartbeats",
        tag: "300–550ms · 250ms",
        what: "Randomized election timeouts, 250ms heartbeats, term voting, majority election, and persisted vote state.",
        purpose:
          "A new leader emerges automatically when the current one disappears.",
      },
      {
        title: "Log replication",
        tag: "nextIndex · matchIndex",
        what: "The leader tracks per-peer next and match indexes, backtracks on conflicts, replicates entries, advances the majority commit index, and applies committed commands in order.",
        purpose:
          "One ordered history across nodes, with no uncommitted entry applied.",
      },
      {
        title: "Client write routing",
        tag: "307 · 503",
        what: "Followers redirect writes to the leader's HTTP address with 307 and a Location header. With no known leader the API returns 503.",
        purpose:
          "Clients can address any node while the cluster keeps a single write authority.",
      },
      {
        title: "Persistent log",
        tag: "SQLite",
        what: "Entries, terms, votes, commit index, and snapshots live in the RAFT_DB_PATH SQLite file. Purge never drops below the retention floor.",
        purpose:
          "Durability across restarts without an external database service.",
      },
      {
        title: "Snapshots",
        tag: "every 1000 · keep 5",
        what: "After SNAPSHOT_LOG_THRESHOLD committed entries, the full state — messages, facts, graphs, global memory, summaries, scores, OVL, visibility — is snapshotted and older snapshots are pruned.",
        purpose:
          "Bounded log replay and a compact recovery point that includes learning state, not just transcripts.",
      },
      {
        title: "gRPC transport",
        tag: "Vote · AppendEntries · InstallSnapshot",
        what: "The proto is loaded at runtime with no codegen. Peers exchange RPCs over RAFT_ADDR; snapshots can be installed on a lagging follower.",
        purpose:
          "A real consensus transport with a narrow, inspectable contract.",
      },
      {
        title: "Recovery",
        tag: "snapshot + replay",
        what: "Startup restores the latest snapshot, sets the applied floor, and replays committed entries. Restored messages are re-enqueued for embedding.",
        purpose:
          "Resume a node from durable state and rebuild derived vectors in the background.",
      },
      {
        title: "Membership control",
        tag: "POST /cluster/*",
        what: "GET /cluster exposes node id, role, leader, term, applied index, and members. Init, add-learner, and change-membership update this node's operational peer and voter sets.",
        purpose:
          "Inspect cluster health and admit or prune allowlisted peers without a restart.",
      },
    ],
  },
  {
    id: "operations",
    num: "11",
    title: "Observability & operations",
    lede: "The memory pipeline exposes its queues, latency, consensus state, and learning loop. Operators can see where time goes and whether retrieval is actually improving.",
    caps: [
      {
        title: "Health & metrics",
        tag: "GET /health · /metrics",
        what: "Health returns an empty 200. Metrics renders Prometheus text with counters, gauges, and histograms for the API, stores, Raft, knowledge, consolidation, history, and OVL.",
        purpose:
          "Works with standard Prometheus/Grafana scraping without a custom agent.",
      },
      {
        title: "Pipeline metrics",
        tag: "counters · histograms",
        what: "Tracks messages by role, context requests, embedding and vector-search duration, queue depth, rerank duration, cache hits, and feedback applications.",
        purpose:
          "Find the bottleneck between write, embed, retrieve, and rerank.",
      },
      {
        title: "Consensus metrics",
        tag: "raft_*",
        what: "Exports current term, commit index, leader flag, leader-change count, snapshot builds/installs, and latest snapshot index.",
        purpose:
          "Alert on elections, stalls, or a node that has fallen behind.",
      },
      {
        title: "Knowledge & history metrics",
        tag: "global_* · summaries",
        what: "Tracks extracted entities and relationships, queue depth, global entity/edge/conflict counts, summaries, consolidations, checkpoints, and reconstruction time.",
        purpose:
          "Watch shared memory growth and the cost of time-travel queries.",
      },
      {
        title: "Learning metrics",
        tag: "feedback · ovl_*",
        what: "Counts positive and negative feedback by mode, applied score updates, decisions, outcomes by success, and memories reweighted.",
        purpose:
          "Verify that the outcome loop is active and moving retrieval, not just recording events.",
      },
      {
        title: "Precision benchmark",
        tag: "bun bench/precision-eval.ts",
        what: "A seeded 60-trial benchmark compares verified feedback, blind placebo feedback, and no feedback across 120 query observations and writes bench/out/run.json. On the default mock embeddings the measured delta can be 0.00 pp because lexical similarity fills the pack before the learned signal can promote a memory.",
        purpose:
          "A placebo-controlled measurement of whether outcome feedback — not drift — changes retrieval precision in a chosen configuration.",
      },
      {
        title: "Tunable surface",
        tag: "environment",
        what: "Embedding provider, dimension, queue sizes, worker pool sizes, retrieval weights, consolidation thresholds, snapshot cadence, and peer lists are all environment-driven.",
        purpose:
          "Fit the same engine to a laptop demo, a single server, or a three-node cluster.",
      },
    ],
  },
];

type ApiRow = { method: string; path: string; desc: string };
type ApiGroup = { title: string; rows: ApiRow[] };

const apiGroups: ApiGroup[] = [
  {
    title: "General",
    rows: [
      { method: "GET", path: "/health", desc: "Empty 200 liveness response." },
      {
        method: "GET",
        path: "/metrics",
        desc: "Prometheus text: counters, gauges, and histograms.",
      },
    ],
  },
  {
    title: "Sessions & memory",
    rows: [
      {
        method: "POST",
        path: "/sessions",
        desc: "Create a session with optional agent_id; returns session_id.",
      },
      {
        method: "POST",
        path: "/sessions/:id/messages",
        desc: "Append a message (204; 422 on missing role or content).",
      },
      {
        method: "GET",
        path: "/sessions/:id/context",
        desc: "Assemble a budgeted context; returns context and query_id.",
      },
      {
        method: "POST",
        path: "/sessions/:id/search",
        desc: "Rank session vectors; returns memory_id, text, and score.",
      },
      {
        method: "PUT",
        path: "/sessions/:id/core-memory",
        desc: "Pin a never-trimmed fact (204; 400 when empty).",
      },
      {
        method: "DELETE",
        path: "/sessions/:id",
        desc: "Delete session + messages/facts/vectors (204); cluster mode prunes every store.",
      },
      {
        method: "POST",
        path: "/sessions/:id/feedback",
        desc: "Apply explicit or set-credit reinforcement to a query_id.",
      },
    ],
  },
  {
    title: "Consolidation",
    rows: [
      {
        method: "GET",
        path: "/sessions/:id/summaries",
        desc: "List stored summaries and their consumed message ids.",
      },
      {
        method: "POST",
        path: "/sessions/:id/consolidate",
        desc: "Enqueue consolidation (202; 503 when the queue is full).",
      },
    ],
  },
  {
    title: "Knowledge graph",
    rows: [
      {
        method: "GET",
        path: "/sessions/:id/knowledge",
        desc: "Session entities and directed relationship edges.",
      },
      {
        method: "GET",
        path: "/sessions/:id/knowledge/entities/:name",
        desc: "Incoming and outgoing neighbors for one entity.",
      },
      {
        method: "GET",
        path: "/sessions/:id/knowledge/path",
        desc: "Breadth-first path from ?from= to ?to=.",
      },
      {
        method: "GET",
        path: "/sessions/:id/knowledge/export",
        desc: "Export JSON, or Graphviz DOT with ?format=dot.",
      },
    ],
  },
  {
    title: "Shared global memory",
    rows: [
      {
        method: "PUT",
        path: "/sessions/:id/visibility",
        desc: "Set Shared or Private; Shared merges into the global graph.",
      },
      {
        method: "GET",
        path: "/knowledge/global",
        desc: "Merged global entities and edges.",
      },
      {
        method: "GET",
        path: "/knowledge/global/entities/:name",
        desc: "Neighbors of an entity in the global graph.",
      },
      {
        method: "GET",
        path: "/knowledge/global/entities/:name/sources",
        desc: "Session ids that contributed this entity.",
      },
      {
        method: "GET",
        path: "/knowledge/global/path",
        desc: "Breadth-first path across shared knowledge.",
      },
      {
        method: "GET",
        path: "/knowledge/global/export",
        desc: "Export the global graph as JSON or DOT.",
      },
      {
        method: "GET",
        path: "/knowledge/global/conflicts",
        desc: "Source and relationship pairs with divergent targets.",
      },
    ],
  },
  {
    title: "History & time travel (cluster only)",
    rows: [
      {
        method: "GET",
        path: "/sessions/:id/at",
        desc: "Reconstruct at ?index=, ?checkpoint=, or ?at= timestamp.",
      },
      {
        method: "GET",
        path: "/sessions/:id/history",
        desc: "Committed log entries for the session.",
      },
      {
        method: "GET",
        path: "/sessions/:id/diff",
        desc: "Diff reconstructed states from ?from= to ?to=.",
      },
      {
        method: "GET",
        path: "/sessions/:id/checkpoints",
        desc: "List named checkpoints.",
      },
      {
        method: "POST",
        path: "/sessions/:id/checkpoints",
        desc: "Create a named checkpoint (201).",
      },
    ],
  },
  {
    title: "Outcome Verification Layer",
    rows: [
      {
        method: "POST",
        path: "/sessions/:id/decisions",
        desc: "Record a decision linked to a query_id (201).",
      },
      {
        method: "GET",
        path: "/sessions/:id/decisions",
        desc: "List decisions recorded for the session.",
      },
      {
        method: "POST",
        path: "/sessions/:id/decisions/:decision_id/actions",
        desc: "Attach an executed action to a decision.",
      },
      {
        method: "POST",
        path: "/sessions/:id/decisions/:decision_id/outcome",
        desc: "Record success/failure and reweight recalled memories.",
      },
      {
        method: "GET",
        path: "/sessions/:id/reliability",
        desc: "Per-memory wins, totals, and reliability rates.",
      },
      {
        method: "GET",
        path: "/knowledge/outcome-stats",
        desc: "Choice and agent win rates since process start.",
      },
    ],
  },
  {
    title: "Cluster operations",
    rows: [
      {
        method: "GET",
        path: "/cluster",
        desc: "Role, leader, term, applied index, members (503 single mode).",
      },
      {
        method: "POST",
        path: "/cluster/init",
        desc: "Mark this node initialized (400 if already initialized).",
      },
      {
        method: "POST",
        path: "/cluster/add-learner",
        desc: "Admit a peer allowlisted in CLUSTER_PEERS (400 otherwise).",
      },
      {
        method: "POST",
        path: "/cluster/change-membership",
        desc: "Replace this node's peer and voter set from members[].",
      },
    ],
  },
];

type EnvRow = { name: string; value: string; desc: string };
type EnvGroup = { title: string; rows: EnvRow[] };

const envGroups: EnvGroup[] = [
  {
    title: "Runtime",
    rows: [
      { name: "PORT", value: "3000", desc: "HTTP listen port." },
      {
        name: "NODE_ID",
        value: "unset",
        desc: "Unset enables single mode; set enables cluster mode.",
      },
      {
        name: "RAFT_ADDR",
        value: "unset",
        desc: "gRPC bind address, for example 127.0.0.1:9001.",
      },
      {
        name: "RAFT_DB_PATH",
        value: "./data/raft/substrate.redb",
        desc: "SQLite log, vote, commit, and snapshot file.",
      },
      {
        name: "CLUSTER_PEERS",
        value: "empty",
        desc: "Comma list id:host:grpcPort for the other nodes.",
      },
      {
        name: "CLUSTER_HTTP_PEERS",
        value: "empty",
        desc: "Comma list id:httpUrl used for 307 redirects.",
      },
    ],
  },
  {
    title: "Retrieval & feedback",
    rows: [
      {
        name: "SHORT_TERM_COUNT",
        value: "20",
        desc: "Maximum recent messages retained per session.",
      },
      {
        name: "MAX_TOKENS_DEFAULT",
        value: "8000",
        desc: "Parsed but not wired: /context falls back to 8000 unless max_tokens is passed.",
      },
      {
        name: "SIMILARITY_THRESHOLD",
        value: "0.7",
        desc: "Parsed but not wired: /context falls back to 0.7 unless similarity_threshold is passed.",
      },
      {
        name: "TOP_K_DEFAULT",
        value: "10",
        desc: "Parsed but not wired: /context falls back to 10 unless long_term_top_k is passed.",
      },
      {
        name: "RETRIEVAL_CANDIDATE_MULTIPLIER",
        value: "2",
        desc: "Candidate widening factor before rerank and threshold.",
      },
      {
        name: "RETRIEVAL_FEEDBACK_WEIGHT",
        value: "1.0",
        desc: "Weight of the normalized learned score in reranking.",
      },
      {
        name: "RETRIEVAL_LEARNING_RATE",
        value: "0.1",
        desc: "EMA alpha for feedback and outcome reweighting.",
      },
      {
        name: "RETRIEVAL_SET_CREDIT_FACTOR",
        value: "0.2",
        desc: "Outcome reward applied to every recalled memory without explicit feedback.",
      },
      {
        name: "RETRIEVAL_CONTEXT_TTL_SECS",
        value: "300",
        desc: "Lifetime of query records used by feedback.",
      },
    ],
  },
  {
    title: "Embeddings & queues",
    rows: [
      {
        name: "EMBEDDING_PROVIDER",
        value: "mock",
        desc: "mock for offline deterministic vectors, openai for semantics.",
      },
      {
        name: "OPENAI_API_KEY",
        value: "empty",
        desc: "Required only when an OpenAI provider or summarizer is selected.",
      },
      {
        name: "OPENAI_BASE_URL",
        value: "https://api.openai.com",
        desc: "Override for compatible gateways and proxies.",
      },
      {
        name: "EMBEDDING_DIMENSION",
        value: "1536",
        desc: "Mock vector size; must match provider output.",
      },
      {
        name: "EMBEDDING_MAX_CONCURRENCY",
        value: "10",
        desc: "Embedding worker pool size.",
      },
      {
        name: "MPSC_CHANNEL_SIZE",
        value: "1000",
        desc: "Bounded embedding queue capacity.",
      },
    ],
  },
  {
    title: "Knowledge",
    rows: [
      {
        name: "KNOWLEDGE_EXTRACTOR",
        value: "mock",
        desc: "mock pattern extraction or openai JSON extraction.",
      },
      {
        name: "KNOWLEDGE_MAX_WORKERS",
        value: "4",
        desc: "Knowledge extraction worker pool size.",
      },
      {
        name: "KNOWLEDGE_CHANNEL_SIZE",
        value: "500",
        desc: "Bounded knowledge extraction queue capacity.",
      },
    ],
  },
  {
    title: "Consolidation",
    rows: [
      {
        name: "SUMMARIZER",
        value: "mock",
        desc: "mock or openai summarization.",
      },
      {
        name: "CONSOLIDATION_THRESHOLD",
        value: "50",
        desc: "Consolidate only when message count is strictly greater.",
      },
      {
        name: "CONSOLIDATION_TARGET_WINDOW",
        value: "20",
        desc: "Newest messages kept after summarization.",
      },
      {
        name: "CONSOLIDATION_MAX_WORKERS",
        value: "2",
        desc: "Summarization worker pool size.",
      },
      {
        name: "CONSOLIDATION_CHANNEL_SIZE",
        value: "100",
        desc: "Bounded consolidation queue capacity.",
      },
    ],
  },
  {
    title: "Snapshots & history",
    rows: [
      {
        name: "SNAPSHOT_LOG_THRESHOLD",
        value: "1000",
        desc: "Committed entries between automatic snapshots.",
      },
      {
        name: "HISTORY_SNAPSHOTS",
        value: "5",
        desc: "Retained snapshots; also defines the history retention floor.",
      },
    ],
  },
];

const methodClass: Record<string, string> = {
  GET: "method-get",
  POST: "method-post",
  PUT: "method-put",
  DELETE: "method-delete",
};

export default function CorePage() {
  return (
    <main className="page-main" id="main">
      <p className="page-eyebrow">Core — capability map</p>
      <h1 className="page-title">Every part of Substrate, explained.</h1>
      <p className="page-intro">
        Substrate is a distributed memory and retrieval system for AI agents.
        This page maps every capability in the codebase: what it is, why it
        exists, and how the pieces fit together — from a single session on a
        laptop to a three-node Raft cluster that can time-travel through its own
        log.
      </p>
      <div className="page-meta">
        <span className="meta-pill">
          <span className="dot" aria-hidden="true" />
          11 capability groups
        </span>
        <span className="meta-pill">37 HTTP routes</span>
        <span className="meta-pill">single + cluster mode</span>
        <span className="meta-pill">Prometheus metrics</span>
      </div>

      <nav className="core-index" aria-label="Capability groups">
        {groups.map((group) => (
          <a href={`#${group.id}`} key={group.id}>
            <span className="idx">{group.num}</span>
            <span>{group.title}</span>
          </a>
        ))}
      </nav>

      <section className="anchor-section" id="architecture">
        <div className="group-head">
          <span className="group-num">00</span>
          <h2 className="group-title">How the pieces fit</h2>
        </div>
        <p className="group-lede">
          One HTTP process owns the stores, the background queues, and — in
          cluster mode — a Raft node. Writes become commands; reads assemble
          context from the resulting memory layers.
        </p>
        <div className="group-body">
          <div className="cap-grid">
            <div className="callout">
              <h3>Write path</h3>
              <p>
                HTTP route → optional Raft clientWrite → leader append →
                majority commit → deterministic state-machine apply → embed and
                knowledge jobs enqueued → 204. Single mode skips Raft and applies
                directly to the in-memory stores.
              </p>
            </div>
            <div className="callout">
              <h3>Read path</h3>
              <p>
                GET context → pinned facts → pair-safe recent trim → embed the
                query (cached) → widened cosine search → learned rerank →
                threshold + top_k → pack the remaining token budget → return
                context plus a query_id for later feedback.
              </p>
            </div>
          </div>
        </div>
      </section>

      <div className="core-groups">
        {groups.map((group) => (
          <section className="core-group" id={group.id} key={group.id}>
            <div className="group-head">
              <span className="group-num">{group.num}</span>
              <h2 className="group-title">{group.title}</h2>
            </div>
            <p className="group-lede">{group.lede}</p>
            <div className="group-body">
              <div className="cap-grid">
                {group.caps.map((cap) => (
                  <article className="cap-card" key={cap.title}>
                    <div className="cap-top">
                      <h3 className="cap-title">{cap.title}</h3>
                      <span className="cap-tag">{cap.tag}</span>
                    </div>
                    <p className="cap-what">{cap.what}</p>
                    <p className="cap-purpose">
                      <b>Purpose</b>
                      <span>{cap.purpose}</span>
                    </p>
                  </article>
                ))}
              </div>
            </div>
          </section>
        ))}
      </div>

      <section className="anchor-section mt-16" id="api">
        <div className="group-head">
          <span className="group-num">12</span>
          <h2 className="group-title">API reference</h2>
        </div>
        <p className="group-lede">
          All 37 routes, grouped by capability. JSON is used unless a route
          returns an empty 204 or a Prometheus/DOT text body. The API has no
          authentication or TLS layer; keep it behind a trusted network or
          reverse proxy.
        </p>
        <div className="group-body">
          <div className="table-wrap">
            <div className="table-scroll">
              <table className="api-table">
                <thead>
                  <tr>
                    <th>Method</th>
                    <th>Path</th>
                    <th>What it does</th>
                  </tr>
                </thead>
                <tbody>
                  {apiGroups.map((apiGroup) => (
                    <tr className="group-row" key={apiGroup.title}>
                      <td colSpan={3}>{apiGroup.title}</td>
                    </tr>
                  )).flatMap((groupRow, index) => [
                    groupRow,
                    ...apiGroups[index]!.rows.map((row) => (
                      <tr key={`${row.method} ${row.path}`}>
                        <td>
                          <span
                            className={`method ${
                              methodClass[row.method] ?? ""
                            }`}
                          >
                            {row.method}
                          </span>
                        </td>
                        <td>
                          <span className="endpoint">{row.path}</span>
                        </td>
                        <td>{row.desc}</td>
                      </tr>
                    )),
                  ])}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      </section>

      <section className="anchor-section mt-16" id="environment">
        <div className="group-head">
          <span className="group-num">13</span>
          <h2 className="group-title">Environment & tuning</h2>
        </div>
        <p className="group-lede">
          The defaults are demo-safe: no database, no API key, deterministic
          embeddings, and a 20-message recent window. Every value below is read
          from the environment at process start.
        </p>
        <div className="group-body">
          <div className="table-wrap">
            <div className="table-scroll">
              <table className="api-table">
                <thead>
                  <tr>
                    <th>Variable</th>
                    <th>Default</th>
                    <th>What it controls</th>
                  </tr>
                </thead>
                <tbody>
                  {envGroups.map((envGroup) => (
                    <tr className="group-row" key={envGroup.title}>
                      <td colSpan={3}>{envGroup.title}</td>
                    </tr>
                  )).flatMap((groupRow, index) => [
                    groupRow,
                    ...envGroups[index]!.rows.map((row) => (
                      <tr key={row.name}>
                        <td>
                          <span className="env-name">{row.name}</span>
                        </td>
                        <td>
                          <span className="env-default">{row.value}</span>
                        </td>
                        <td>{row.desc}</td>
                      </tr>
                    )),
                  ])}
                </tbody>
              </table>
            </div>
          </div>
          <div className="note note-warn mt-8">
            <span className="note-icon">
              <AlertIcon />
            </span>
            <div className="note-body">
              <b>Operational boundaries.</b> The HTTP API ships without
              authentication or TLS. REDIS_URL and LANCE_DB_PATH are reserved
              placeholders; the current build uses in-memory stores plus SQLite
              for the Raft log. Mock embeddings are lexical, not semantic.
              MAX_TOKENS_DEFAULT, SIMILARITY_THRESHOLD, and TOP_K_DEFAULT are
              parsed into config but are not yet read by the /context route,
              which uses the 8000 / 0.7 / 10 fallbacks shown above. Summaries are
              stored for inspection but are not automatically injected into
              assembled context. The global conflict scan currently emits
              malformed field names. Cluster membership changes apply to the node
              that receives the request, not as a joint-consensus
              reconfiguration.
            </div>
          </div>
          <span className="mt-8" aria-hidden="true" />
        </div>
      </section>

      <div className="page-ctas">
        <Link className="btn btn-primary" href="/demo">
          Run the guided demo
        </Link>
        <Link className="text-link" href="/">
          Back to home
        </Link>
      </div>
    </main>
  );
}
