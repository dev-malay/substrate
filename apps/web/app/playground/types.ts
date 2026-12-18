export type Visibility = "Private" | "Shared";

export type GraphScope = "session" | "global";

export type InspectorTab = "context" | "graph" | "learning" | "cluster" | "metrics";

export type Tone = "green" | "amber" | "red" | "blue" | "violet" | "neutral";

export type Entity = {
  name: string;
  entity_type: string;
  attributes?: Record<string, string>;
};

export type Relationship = {
  from: string;
  to: string;
  relationship_type: string;
};

export type RelatedEntity = {
  name: string;
  entity_type: string;
  relationship_type: string;
  direction: "incoming" | "outgoing";
};

export type PathEdge = {
  from: string;
  relationship_type: string;
  to: string;
};

export type Message = {
  id: string;
  sessionId: string;
  role: "user" | "assistant" | "system";
  content: string;
  timestamp: string;
  embeddingStatus?: "pending" | "processing" | "completed" | "failed";
};

export type Memory = {
  memory_id: string;
  text: string;
  score: number;
};

export type MetricRow = {
  name: string;
  labels: Record<string, string>;
  value: number;
};

export type SearchResult = {
  memory_id: string;
  text: string;
  score: number;
};

export type Summary = {
  id: string;
  text: string;
  created_at_index: number;
  consumed_message_ids: string[];
  consumed_count: number;
  model: string;
  prompt_version: string;
};

export type Decision = {
  id: string;
  session_id: string;
  query_id?: string;
  context: string;
  memory_ids: string[];
  choice: string;
  confidence: number;
  agent_id?: string;
  created_at: string;
  status: "open" | "acted" | "closed";
};

export type ReliabilityRow = {
  memory_id: string;
  wins: number;
  total: number;
  rate: number;
};

export type ChoiceStat = {
  choice: string;
  wins: number;
  total: number;
  rate: number;
};

export type AgentStat = {
  agent_id: string;
  decisions: number;
  wins: number;
  rate: number;
};

export type OutcomeStats = {
  choices: ChoiceStat[];
  agents: AgentStat[];
};

export type Conflict = {
  from: string;
  relationship_type: string;
  targets: string[];
};

export type KnowledgeGraphData = {
  entities: Entity[];
  edges: Relationship[];
};

export type ReconstructedState = {
  at_index: number;
  messages: Array<{ id: string; role: string; content: string }>;
  facts: string[];
  entities: Entity[];
  relationships: Relationship[];
  summaries: Summary[];
};

export type StateDiff = {
  entities_added: Entity[];
  entities_removed: Entity[];
  relationships_added: Relationship[];
  relationships_removed: Relationship[];
  facts_added: string[];
  facts_removed: string[];
  summaries_added: Summary[];
  summaries_removed: Summary[];
  message_count_delta: number;
};

export type HistoryEntry = {
  index: number;
  kind: string;
  session_id: string;
};

export type Checkpoint = {
  session_id: string;
  name: string;
  at_index: number;
};

export type RedirectHop = {
  status: number;
  from_node: number;
  from_port: number;
  to_node: number;
  to_port: number;
  location: string;
};

export type CallEnvelope<T = unknown> = {
  ok: boolean;
  status: number;
  node_id: number;
  port: number;
  redirects: RedirectHop[];
  duration_ms: number;
  content_type?: string;
  body: T | null;
  error?: string;
};

export type CallTrace = {
  nodeId: number;
  port: number;
  redirects: RedirectHop[];
  durationMs: number;
  status: number;
};

export type ClusterNodeCluster = {
  node_id: number;
  role: string;
  leader_id: number | null;
  term: number;
  last_applied_index: number;
  members: Array<{ id: number; addr: string }>;
};

export type ClusterNodeView = {
  id: number;
  port: number;
  grpc_port: number;
  running: boolean;
  pid: number | null;
  online: boolean;
  cluster: ClusterNodeCluster | null;
};

export type ProvidersInfo = {
  embeddings: { provider: string; model: string };
  knowledge_extractor: { provider: string; model: string };
  summarizer: { provider: string; model: string };
  cluster: {
    node_id: number;
    peers: Array<{ id: number; http_addr: string }>;
  } | null;
  config: {
    short_term_count: number;
    consolidation_threshold: number;
    consolidation_target_window: number;
    max_tokens_default: number;
    similarity_threshold: number;
    top_k_default: number;
    retrieval_learning_rate: number;
    retrieval_feedback_weight: number;
    retrieval_context_ttl_secs: number;
    embedding_max_concurrency: number;
    knowledge_max_workers: number;
    consolidation_max_workers: number;
  };
};

export type LogEntry = {
  at: string;
  node: string;
  line: string;
};

export type ControlStatus = {
  control_port: number;
  web_port: number;
  playground_url: string;
  nodes: ClusterNodeView[];
  providers: ProvidersInfo | null;
  logs: LogEntry[];
  playground_config: {
    consolidation_threshold: string;
    consolidation_target_window: string;
  };
};

export type ChatInfo = {
  ready: boolean;
  provider: string | null;
  model: string | null;
  reason?: string;
};

export type ContextSnapshot = {
  context: string;
  queryId: string;
  at: number;
  source: string;
};

export type ParsedContext = {
  facts: string[];
  memories: string[];
  recent: Array<{ role: string; content: string }>;
  raw: string;
  lineCount: number;
  approxTokens: number;
};

export type ReplicationRow = {
  nodeId: number;
  online: boolean;
  role: string;
  hasMessage: boolean;
  appliedIndex: number | null;
  note?: string;
};

export type GraphFocus = {
  scope: GraphScope;
  selected?: string | null;
  path?: PathEdge[];
  nonce: number;
};

export type ChatData =
  | {
      kind: "chat";
      answer: string;
      plainAnswer?: string;
      compare: boolean;
      provider: string;
      model: string;
      durationMs: number;
      plainDurationMs?: number;
      memoriesUsed: number;
      contextLines: { facts: number; memories: number; recent: number };
      contextRaw: string;
      queryId: string | null;
      memoryStored: boolean;
      replyStored: boolean;
      embeddingNote?: string;
    }
  | { kind: "fact"; fact: string }
  | { kind: "search"; query: string; results: SearchResult[] }
  | { kind: "context"; snapshot: ContextSnapshot; parsed: ParsedContext }
  | {
      kind: "graph";
      scope: GraphScope;
      graph: KnowledgeGraphData;
      conflictCount?: number;
    }
  | {
      kind: "entity";
      scope: GraphScope;
      name: string;
      related: RelatedEntity[];
      sources?: string[];
    }
  | {
      kind: "path";
      scope: GraphScope;
      from: string;
      to: string;
      path: PathEdge[];
      graph: KnowledgeGraphData;
    }
  | { kind: "sources"; entity: string; sources: string[] }
  | { kind: "conflicts"; conflicts: Conflict[] }
  | { kind: "visibility"; visibility: Visibility }
  | {
      kind: "feedback";
      memory: { memory_id: string; text: string };
      signal: "positive" | "negative";
      count: number;
      before: number;
      after: number;
      applied: number;
    }
  | {
      kind: "decision";
      decisionId: string;
      choice: string;
      confidence: number;
      linkedMemories: number;
      status: string;
    }
  | {
      kind: "action";
      decisionId: string;
      decisionChoice?: string;
      actionKind: string;
      detail: string;
    }
  | {
      kind: "outcome";
      decisionId: string;
      decisionChoice?: string;
      success: boolean;
      note: string;
      profit?: number;
      reweighted: number;
    }
  | {
      kind: "decisions";
      decisions: Decision[];
      reliability: ReliabilityRow[];
      memoryTexts: Record<string, string>;
      outcomeStats: OutcomeStats;
    }
  | {
      kind: "reliability";
      reliability: ReliabilityRow[];
      memoryTexts: Record<string, string>;
      outcomeStats: OutcomeStats;
      decisions: Decision[];
    }
  | {
      kind: "summary";
      summary: Summary | null;
      status: "created" | "existing" | "not_enough" | "timeout";
      messageCount: number;
      threshold: number;
      window: number;
    }
  | {
      kind: "summaries";
      summaries: Summary[];
      messageCount: number;
      threshold: number;
      window: number;
    }
  | { kind: "checkpoint"; checkpoint: Checkpoint }
  | { kind: "checkpoints"; checkpoints: Checkpoint[] }
  | { kind: "state"; label: string; state: ReconstructedState }
  | { kind: "diff"; from: number; to: number; diff: StateDiff }
  | { kind: "history"; entries: HistoryEntry[]; lastIndex: number }
  | { kind: "metrics"; text: string }
  | {
      kind: "cluster";
      status: ControlStatus;
      headline: string;
      waitNote?: string;
    }
  | {
      kind: "replication";
      rows: ReplicationRow[];
      hops: RedirectHop[];
      probeText: string;
      verified: boolean;
      leaderId: number | null;
      probeId: string;
      embeddingNote?: string;
    }
  | { kind: "logs"; entries: LogEntry[] }
  | { kind: "info"; info: ProvidersInfo; chat: ChatInfo }
  | { kind: "help" }
  | { kind: "session"; action: "new" | "deleted" | "reset"; sessionId: string };

export type PromptSuggestion = {
  label: string;
  prompt: string;
};

export type ChatItem = {
  id: string;
  role: "user" | "assistant";
  createdAt: number;
  text?: string;
  pending?: boolean;
  stage?: string;
  intent?: string;
  tone?: Tone;
  title?: string;
  body?: string;
  data?: ChatData;
  trace?: CallTrace;
  error?: boolean;
  suggestions?: PromptSuggestion[];
};

export type LabResult = {
  intent: string;
  tone?: Tone;
  title?: string;
  body?: string;
  data?: ChatData;
  trace?: CallTrace;
};
