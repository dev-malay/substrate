export type PromptExample = {
  label: string;
  prompt: string;
};

export type PromptGroup = {
  id: string;
  title: string;
  blurb: string;
  icon: string;
  prompts: PromptExample[];
};

export const TEACH_PROMPT =
  "Remember that the Quillon Labs renewal code is KESTREL-4821-QX and the account manager is Tessa Vorn.";
export const PIN_PROMPT =
  "Pin as a core fact: Always confirm the account manager before sharing a renewal code.";
export const COMPARE_PROMPT =
  "Compare with and without Substrate: Who manages the Quillon Labs account and what is the renewal code?";
export const FOLLOW_UP_PROMPT =
  "Remember that Quillon Labs prefers renewal reminders three weeks before the contract ends.";

export const PROMPT_GROUPS: PromptGroup[] = [
  {
    id: "basics",
    title: "Teach and ask",
    blurb: "Normal chat turns are stored, embedded, and recalled on later questions.",
    icon: "sparkles",
    prompts: [
      { label: "Teach a fact", prompt: TEACH_PROMPT },
      { label: "Ask with memory", prompt: "Who manages the Quillon Labs account and what is the renewal code?" },
      { label: "Compare on vs off", prompt: COMPARE_PROMPT },
      { label: "Pin a core fact", prompt: PIN_PROMPT },
      { label: "Teach another detail", prompt: FOLLOW_UP_PROMPT },
      { label: "Ask the follow-up", prompt: "When does Quillon Labs prefer renewal reminders?" },
    ],
  },
  {
    id: "recall",
    title: "Recall and context",
    blurb: "Look inside vector search and the token-budgeted prompt the model receives.",
    icon: "search",
    prompts: [
      { label: "Search memory", prompt: "Search memory for: renewal code" },
      { label: "Ask what is remembered", prompt: "What do you remember about Quillon Labs?" },
      { label: "Assemble context", prompt: "Assemble context" },
    ],
  },
  {
    id: "graph",
    title: "Knowledge graph",
    blurb: "Inspect entities, traverse relationships, and share knowledge across sessions.",
    icon: "graph",
    prompts: [
      { label: "Show session graph", prompt: "Show the knowledge graph" },
      { label: "Inspect an entity", prompt: "Show entity Tessa Vorn in the graph" },
      { label: "Find a graph path", prompt: "Find a path in the graph from Tessa Vorn to KESTREL-4821-QX" },
      { label: "Share this session", prompt: "Share this session" },
      { label: "Show global graph", prompt: "Show the global graph" },
      { label: "Show provenance", prompt: "Show sources for Quillon Labs in global memory" },
      { label: "Show conflicts", prompt: "Show global conflicts" },
      { label: "Make session private", prompt: "Make this session private" },
    ],
  },
  {
    id: "learning",
    title: "Learning loop",
    blurb: "Feedback and real outcomes reweight memories so future context ranks better.",
    icon: "brain",
    prompts: [
      { label: "Positive feedback x6", prompt: "Give positive feedback 6 times on the renewal code memory" },
      { label: "Negative feedback x2", prompt: "Give negative feedback 2 times on the renewal code memory" },
      { label: "Show reliability", prompt: "Show reliability" },
      { label: "Record a decision", prompt: "Record decision: Send the renewal reminder to Quillon Labs" },
      { label: "Attach an action", prompt: "Attach action: email: sent the renewal reminder to Tessa Vorn" },
      { label: "Record a good outcome", prompt: "Record outcome: success, reply came back same day" },
      { label: "Record a bad outcome", prompt: "Record outcome: failure, customer did not reply" },
      { label: "Show decision log", prompt: "Show decisions" },
    ],
  },
  {
    id: "consolidation",
    title: "Consolidation",
    blurb: "The playground lowers the summary threshold to 4 messages so summaries are easy to see.",
    icon: "layers",
    prompts: [
      { label: "Summarize now", prompt: "Summarize the conversation" },
      { label: "Show summaries", prompt: "Show summaries" },
    ],
  },
  {
    id: "history",
    title: "History and checkpoints",
    blurb: "Every write has a Raft log index. Reconstruct the session at any retained point.",
    icon: "history",
    prompts: [
      { label: "Create checkpoint", prompt: "Create a checkpoint called after-facts" },
      { label: "List checkpoints", prompt: "Show checkpoints" },
      { label: "View checkpoint", prompt: "Show checkpoint after-facts" },
      { label: "Session history", prompt: "Show history" },
      { label: "State at index 0", prompt: "Show state at index 0" },
      { label: "Diff two indices", prompt: "Diff from 0 to 5" },
    ],
  },
  {
    id: "cluster",
    title: "Cluster and Raft",
    blurb: "Three live nodes on local ports. Stop a leader, watch an election, and verify replication.",
    icon: "server",
    prompts: [
      { label: "Cluster status", prompt: "Show cluster status" },
      { label: "Write via a follower", prompt: "Send through a follower: Remember that the backup contact is Ivo." },
      { label: "Replication check", prompt: "Run replication check" },
      { label: "Kill the leader", prompt: "Kill the leader" },
      { label: "Restart the leader", prompt: "Restart the leader" },
      { label: "Restart node 2", prompt: "Restart node 2" },
      { label: "Start node 2", prompt: "Start node 2" },
      { label: "Show node logs", prompt: "Show cluster logs" },
      { label: "Reset cluster", prompt: "Reset cluster" },
    ],
  },
  {
    id: "runtime",
    title: "Runtime and metrics",
    blurb: "See which real providers are active and read Prometheus metrics from the node.",
    icon: "gauge",
    prompts: [
      { label: "Show metrics", prompt: "Show metrics" },
      { label: "Show providers", prompt: "Show providers" },
      { label: "Start a new session", prompt: "Start a new session" },
      { label: "Delete this session", prompt: "Delete this session" },
      { label: "What can I try?", prompt: "What can I try here?" },
    ],
  },
];

export const STARTER_PROMPTS: PromptExample[] = [
  { label: "Teach a fact", prompt: TEACH_PROMPT },
  { label: "Pin a core fact", prompt: PIN_PROMPT },
  { label: "Compare on vs off", prompt: COMPARE_PROMPT },
  { label: "What can I try?", prompt: "What can I try here?" },
];

export const EXPLORE_PROMPTS: PromptExample[] = [
  { label: "Compare on vs off", prompt: COMPARE_PROMPT },
  { label: "Search memory", prompt: "Search memory for: renewal code" },
  { label: "Show the graph", prompt: "Show the knowledge graph" },
  { label: "Positive feedback x6", prompt: "Give positive feedback 6 times on the renewal code memory" },
  { label: "Record decision", prompt: "Record decision: Send the renewal reminder to Quillon Labs" },
  { label: "Cluster status", prompt: "Show cluster status" },
];

export function promptCount(): number {
  return PROMPT_GROUPS.reduce((total, group) => total + group.prompts.length, 0);
}
