import type { GraphScope } from "./types";

export type PromptIntent =
  | { type: "help" }
  | { type: "chat"; question: string; compare?: boolean }
  | { type: "search"; query: string }
  | { type: "context" }
  | { type: "graph"; scope: GraphScope }
  | { type: "entity"; name: string; scope: GraphScope }
  | { type: "path"; from: string; to: string; scope: GraphScope }
  | { type: "sources"; entity: string }
  | { type: "conflicts" }
  | { type: "share" }
  | { type: "private" }
  | {
      type: "feedback";
      signal: "positive" | "negative";
      count: number;
      target: string;
    }
  | { type: "decision"; choice: string; confidence?: number }
  | { type: "action"; kind: string; detail: string }
  | { type: "outcome"; success: boolean; note: string; profit?: number }
  | { type: "decisions" }
  | { type: "reliability" }
  | { type: "summarize" }
  | { type: "summaries" }
  | { type: "checkpoint"; name: string; atIndex?: number }
  | { type: "checkpoints" }
  | { type: "state"; index?: number; checkpoint?: string }
  | { type: "diff"; from: number; to: number }
  | { type: "history" }
  | { type: "metrics" }
  | { type: "info" }
  | { type: "clusterStatus" }
  | { type: "clusterLogs" }
  | { type: "stopLeader" }
  | { type: "restartLeader" }
  | { type: "stopNode"; id: number }
  | { type: "startNode"; id: number }
  | { type: "restartNode"; id: number }
  | { type: "resetCluster" }
  | { type: "replicationCheck" }
  | { type: "sendFollower"; text: string }
  | { type: "newSession" }
  | { type: "deleteSession" }
  | { type: "pinFact"; fact: string };

const NODE_WORDS: Record<string, number> = {
  one: 1,
  two: 2,
  three: 3,
};

function parseNodeId(token: string | undefined): number {
  if (!token) return -1;
  const key = token.toLowerCase();
  if (key in NODE_WORDS) return NODE_WORDS[key]!;
  const n = Number(key);
  return Number.isInteger(n) && n > 0 ? n : -1;
}

function parseCount(token: string | undefined): number {
  if (!token) return 1;
  const n = Number(token);
  if (!Number.isFinite(n)) return 1;
  return Math.max(1, Math.min(20, Math.trunc(n)));
}

function cleanName(text: string): string {
  return text
    .trim()
    .replace(/^["'`]+|["'`]+$/g, "")
    .replace(/[.!?]+$/g, "")
    .trim();
}

function cleanTarget(text: string): string {
  return cleanName(text.replace(/^(?:the|a|an)\s+/i, ""));
}

function isGlobalText(text: string): boolean {
  return /\bglobal\b/i.test(text);
}

function parseCompare(raw: string): string | null {
  const patterns = [
    /^(?:please\s+)?compare\s+(?:the\s+answer\s+|the\s+response\s+|answers?\s+)?with\s+and\s+without\s+(?:substrate(?:\s+memory)?|memory)(?:\s*[:\-]\s*|\s+)(.+)$/i,
    /^(?:please\s+)?compare\s+(?:the\s+answer\s+)?(.+?)\s+with\s+and\s+without\s+(?:substrate(?:\s+memory)?|memory)[?.!]*$/i,
    /^(?:show\s+|ask\s+)?with\s+and\s+without\s+(?:substrate(?:\s+memory)?|memory)\s*[:\-]\s*(.+)$/i,
    /^(?:compare\s+)?memory\s+on\s+and\s+off\s*[:\-]\s*(.+)$/i,
    /^compare\s+(?:with|both)\s+(?:substrate\s+)?memory\s+on\s+and\s+off\s*[:\-]\s*(.+)$/i,
  ];
  for (const pattern of patterns) {
    const match = raw.match(pattern);
    if (match && match[1] && match[1].trim()) {
      return match[1].trim().replace(/[?.!]+$/g, "").trim();
    }
  }
  return null;
}

function parseOutcome(text: string): {
  success: boolean;
  note: string;
  profit?: number;
} {
  let rest = text.trim();
  let success = true;
  const negativePrefix =
    /^(?:failure|failed|fail|unsuccessful|not\s+successful|lost|loss|lose|negative|no|false|did\s+not\s+work|didn't\s+work)\b[\s,:;\-]*/i;
  const positivePrefix =
    /^(?:success(?:ful)?|succeeded|worked|won|win|positive|yes|true)\b[\s,:;\-]*/i;

  if (negativePrefix.test(rest)) {
    success = false;
    rest = rest.replace(negativePrefix, "").trim();
  } else if (positivePrefix.test(rest)) {
    success = true;
    rest = rest.replace(positivePrefix, "").trim();
  } else if (/\b(?:did\s+not\s+work|didn't\s+work|failed|failure|unsuccessful|not\s+successful)\b/i.test(rest)) {
    success = false;
  }

  let profit: number | undefined;
  const profitMatch =
    rest.match(/\bprofit\s*[:=]?\s*\$?\s*(-?\d+(?:\.\d+)?)/i) ||
    rest.match(/\$\s*(-?\d+(?:\.\d+)?)\s*(?:in\s+)?(?:profit|gain)\b/i);
  if (profitMatch && profitMatch.index !== undefined) {
    const value = Number(profitMatch[1]);
    if (Number.isFinite(value)) profit = value;
    rest = (
      rest.slice(0, profitMatch.index) +
      rest.slice(profitMatch.index + profitMatch[0].length)
    )
      .replace(/^[\s,:;\-]+/, "")
      .replace(/[\s,:;\-]+$/, "")
      .replace(/\s{2,}/g, " ");
  }

  return {
    success,
    note: rest.replace(/[.!?]+$/g, "").trim(),
    profit,
  };
}

export function routePrompt(input: string): PromptIntent {
  const raw = input.trim().replace(/\s+/g, " ");

  if (
    /^(?:help|prompt ideas)[?.!]*$/i.test(raw) ||
    /^what can (?:i|you) (?:do|try)(?:\s+here|\s+in (?:the|this) playground)?[?.!]*$/i.test(raw) ||
    /^how (?:do|does) (?:i|this|it) work(?: here)?[?.!]*$/i.test(raw) ||
    /^(?:show|see|give)(?: me)? (?:some )?(?:examples?|prompts?|ideas)(?: of what i can try)?[?.!]*$/i.test(raw)
  ) {
    return { type: "help" };
  }

  // Explicit follower tunnel prefix wins before any other routing so the
  // message body is never parsed as a command.
  let match = raw.match(
    /^(?:send|write|post|push)\s+(?:this\s+|it\s+|a\s+message\s+)?through\s+(?:a\s+)?follower\s*[:\-]\s*(.+)$/i,
  );
  if (match && match[1] && match[1].trim()) {
    return { type: "sendFollower", text: match[1].trim() };
  }
  match = raw.match(
    /^(?:send|write|post)\s+(.+?)\s+through\s+(?:a\s+)?follower[?.!]*$/i,
  );
  if (match && match[1] && match[1].trim()) {
    return { type: "sendFollower", text: cleanName(match[1]) };
  }

  // ---------- Cluster control ----------
  if (
    /^(?:please\s+)?(?:reset|wipe|rebuild|clear)\s+(?:the\s+)?(?:cluster|raft|playground)(?:\s+(?:data|state|logs?))?(?:\s+now)?[.!?]*$/i.test(raw)
  ) {
    return { type: "resetCluster" };
  }

  if (
    /^(?:show|view|see|open|tail|get)\s+(?:the\s+)?(?:cluster|node|raft|playground)\s+logs?\b/i.test(raw) ||
    /^(?:cluster|node|raft)\s+logs?\b/i.test(raw)
  ) {
    return { type: "clusterLogs" };
  }

  if (
    /\b(?:cluster\s+(?:status|state|health|info|overview)|raft\s+(?:status|state|info)|show\s+(?:me\s+)?(?:the\s+)?(?:cluster|nodes|raft\s+cluster)|which\s+node\s+is\s+(?:the\s+)?leader|who\s+is\s+(?:the\s+)?(?:current\s+)?leader|what(?:'s| is)\s+(?:the\s+)?(?:cluster|leader)(?:\s+(?:status|state|doing))?|is\s+the\s+cluster\s+(?:healthy|ok|up))\b/i.test(raw)
  ) {
    return { type: "clusterStatus" };
  }

  if (
    /^(?:please\s+)?(?:kill|stop|shut\s?down|take\s+down|terminate)\s+(?:the\s+)?(?:current\s+)?leader(?:\s+node)?(?:\s+now)?[.!?]*$/i.test(raw) ||
    /^(?:please\s+)?(?:kill|stop|shut\s?down|take\s+down|terminate)\s+(?:the\s+)?node\s+(?:that\s+is\s+)?(?:the\s+)?leader(?:\s+now)?[.!?]*$/i.test(raw)
  ) {
    return { type: "stopLeader" };
  }

  if (
    /^(?:please\s+)?(?:restart|reboot)\s+(?:the\s+)?(?:current\s+)?leader(?:\s+node)?(?:\s+now)?[.!?]*$/i.test(raw)
  ) {
    return { type: "restartLeader" };
  }

  let nodeMatch = raw.match(
    /^(?:please\s+)?(?:restart|reboot)\s+(?:the\s+)?node\s+(\d+|one|two|three)(?:\s+now)?[.!?]*$/i,
  );
  if (nodeMatch) {
    return { type: "restartNode", id: parseNodeId(nodeMatch[1]) };
  }

  nodeMatch = raw.match(
    /^(?:please\s+)?(?:stop|kill|shut\s?down|terminate|take\s+down)\s+(?:the\s+)?node\s+(\d+|one|two|three)(?:\s+now)?[.!?]*$/i,
  );
  if (nodeMatch) {
    return { type: "stopNode", id: parseNodeId(nodeMatch[1]) };
  }

  nodeMatch = raw.match(
    /^(?:please\s+)?start\s+(?:the\s+)?node\s+(\d+|one|two|three)(?:\s+now)?[.!?]*$/i,
  );
  if (nodeMatch) {
    return { type: "startNode", id: parseNodeId(nodeMatch[1]) };
  }

  if (
    /^(?:please\s+)?(?:(?:run\s+)?(?:a\s+)?replication\s+(?:check|test|probe)|(?:check|verify|test)\s+(?:the\s+)?replication|is\s+replication\s+(?:working|healthy|ok)|run\s+(?:a\s+)?replication)(?:\s+now)?[.!?]*$/i.test(raw)
  ) {
    return { type: "replicationCheck" };
  }

  // ---------- Session actions ----------
  if (
    /^(?:start|begin|open|create)\s+(?:a\s+)?(?:new|fresh|another)\s+session\b/i.test(raw) ||
    /^(?:new|fresh)\s+session\b/i.test(raw) ||
    /^switch\s+to\s+(?:a\s+)?(?:new|fresh)\s+session\b/i.test(raw)
  ) {
    return { type: "newSession" };
  }

  if (
    /^(?:delete|remove|wipe|clear|end)\s+(?:this|the\s+current|current|the)\s+session\b/i.test(raw) ||
    /^delete\s+session\b/i.test(raw)
  ) {
    return { type: "deleteSession" };
  }

  // ---------- Compare with and without Substrate ----------
  const compared = parseCompare(raw);
  if (compared) {
    return { type: "chat", question: compared, compare: true };
  }

  // ---------- Core memory ----------
  match =
    raw.match(
      /^(?:pin|save|keep|lock|store)\s+(?:(?:this|that)\s+)?(?:as\s+)?(?:a\s+)?(?:core\s+)?(?:fact|memory)\s*[:\-]\s*(.+)$/i,
    ) ||
    raw.match(
      /^(?:pin|add|save)\s+(?:(?:this|that)\s+)?(?:to\s+|into\s+)?core\s+memory\s*[:\-]\s*(.+)$/i,
    ) ||
    raw.match(
      /^(?:pin|save|keep|lock)\s+(?:(?:this|that)\s+)?(?:as\s+)?(?:a\s+)?core\s+fact\s*[:\-]\s*(.+)$/i,
    );
  if (match && match[1] && match[1].trim()) {
    return { type: "pinFact", fact: match[1].trim() };
  }

  // ---------- Global and session knowledge graph ----------
  match = raw.match(
    /^(?:(?:show|list|view|inspect|find)\s+)?(?:the\s+)?(?:sources|provenance)\s+(?:for|of)\s+(.+?)(?:\s+in\s+(?:the\s+)?global(?:\s+(?:graph|memory))?)?[?.!]*$/i,
  );
  if (!match) {
    match = raw.match(
      /^where\s+does\s+(.+?)\s+come\s+from(?:\s+in\s+(?:the\s+)?global(?:\s+(?:graph|memory))?)?[?.!]*$/i,
    );
  }
  if (match && match[1] && cleanName(match[1])) {
    return { type: "sources", entity: cleanName(match[1]) };
  }

  if (
    /^(?:show|list|view|inspect|check)?\s*(?:any\s+)?(?:global\s+|knowledge\s+|graph\s+)?conflicts?(?:\s+in\s+(?:the\s+)?global(?:\s+memory|\s+graph)?)?[?.!]*$/i.test(raw) ||
    /^are\s+there\s+(?:any\s+)?(?:global\s+|knowledge\s+|graph\s+)?conflicts?\b/i.test(raw)
  ) {
    return { type: "conflicts" };
  }

  if (
    /\bpath\b/i.test(raw) &&
    /\bfrom\b/i.test(raw) &&
    /\bto\b/i.test(raw) &&
    /^(?:find|show|get|trace|what(?:'s| is)|path|global|is\s+there|give)\b/i.test(raw)
  ) {
    const pathMatch = raw.match(
      /\bfrom\s+(.+?)\s+to\s+(.+?)(?:\s+in\s+(?:the\s+)?(?:global\s+)?(?:knowledge\s+)?(?:memory\s+)?graph)?[?.!]*$/i,
    );
    if (pathMatch) {
      const from = cleanName(pathMatch[1] || "");
      const to = cleanName(pathMatch[2] || "");
      if (from && to) {
        return {
          type: "path",
          scope: isGlobalText(raw) ? "global" : "session",
          from,
          to,
        };
      }
    }
  }

  match = raw.match(
    /^(?:show|inspect|open|view|describe)\s+(?:the\s+)?(global\s+)?(?:knowledge\s+)?(?:graph\s+)?(?:entity|node)\s*[:\-]?\s*(.+?)(?:\s+in\s+(?:the\s+)?(global\s+)?(?:knowledge\s+)?graph)?[?.!]*$/i,
  );
  if (match && match[2] && cleanName(match[2])) {
    return {
      type: "entity",
      scope: (match[1] || match[3] || isGlobalText(raw)) ? "global" : "session",
      name: cleanName(match[2]),
    };
  }

  match = raw.match(
    /^(?:what(?:'s| is)\s+connected\s+to|what\s+is\s+related\s+to|show\s+connections\s+(?:for|to)|show\s+neighbors\s+of|show\s+relations\s+(?:for|of))\s+(.+?)(?:\s+in\s+(?:the\s+)?(global\s+)?(?:knowledge\s+)?graph)?[?.!]*$/i,
  );
  if (match && match[1] && cleanName(match[1])) {
    return {
      type: "entity",
      scope: (match[2] || isGlobalText(raw)) ? "global" : "session",
      name: cleanName(match[1]),
    };
  }

  match = raw.match(
    /^show\s+(?:me\s+)?(.+?)\s+in\s+(?:the\s+)?(global\s+)?(?:knowledge\s+)?graph[?.!]*$/i,
  );
  if (match && match[1] && cleanName(match[1])) {
    return {
      type: "entity",
      scope: (match[2] || isGlobalText(raw)) ? "global" : "session",
      name: cleanName(match[1]),
    };
  }

  if (
    /^(?:(?:show|open|view|inspect|display|see)\s+(?:me\s+)?(?:the\s+)?(?:global\s+)?(?:knowledge\s+|memory\s+)?graph|(?:global\s+)?(?:knowledge\s+)?graph)[?.!]*$/i.test(raw) ||
    /^(?:what(?:'s| is)\s+in\s+(?:the\s+)?(?:global\s+)?(?:knowledge\s+)?graph)\b/i.test(raw)
  ) {
    return { type: "graph", scope: isGlobalText(raw) ? "global" : "session" };
  }

  if (
    /^(?:share|publish)\s+(?:this\s+|the\s+|my\s+|our\s+)?(?:current\s+)?(?:session|memory|graph)\b/i.test(raw) ||
    /^make\s+(?:this|the|my)?\s*(?:current\s+)?(?:session|memory)\s+(?:shared|public|global)\b/i.test(raw) ||
    /^(?:share|publish)\s+(?:it|this)\b/i.test(raw)
  ) {
    return { type: "share" };
  }

  if (
    /^(?:make|set|keep|mark)\s+(?:this|the|my)?\s*(?:current\s+)?(?:session|memory)\s+private\b/i.test(raw) ||
    /^(?:unshare|privatize|hide)\s+(?:this|the|my)?\s*(?:session|memory|it)?\b/i.test(raw) ||
    /^make\s+(?:it|this)\s+private\b/i.test(raw)
  ) {
    return { type: "private" };
  }

  // ---------- Memory search ----------
  match = raw.match(
    /^(?:search|find|look\s*up|lookup|recall|retrieve)\s+(?:(?:my|the|our)\s+)?(?:(?:long[- ]term|working|vector)\s+)?(?:memories|memory)\s*(?:for|about|on)?\s*[:\-]?\s*(.+)$/i,
  );
  if (!match) {
    match = raw.match(/^what\s+do\s+you\s+remember\s+about\s+(.+?)[?.!]*$/i);
  }
  if (!match) {
    match = raw.match(/^memory\s+search\s*[:\-]?\s*(.+)$/i);
  }
  if (!match) {
    match = raw.match(/^(?:recall|retrieve)\s+(.+?)\s+from\s+(?:my\s+)?memory[?.!]*$/i);
  }
  if (!match) {
    match = raw.match(/^look\s*up\s+(.+?)\s+in\s+(?:my\s+)?memory[?.!]*$/i);
  }
  if (!match) {
    match = raw.match(/^(?:search|recall)\s*[:\-]\s*(.+)$/i);
  }
  if (match && match[1]) {
    const query = cleanName(match[1].replace(/\s+in\s+(?:my\s+)?memory$/i, ""));
    if (query) return { type: "search", query };
  }

  // ---------- Context assembly ----------
  if (
    /^(?:(?:please\s+)?(?:assemble|build|preview|show|view|inspect|compose|display|get)\s+(?:me\s+)?(?:the\s+|my\s+|a\s+)?(?:token[- ]budgeted\s+)?context(?:\s+window|\s+assembly|\s+prompt)?|context\s+assembly|what\s+context\s+(?:does|will|would)\s+(?:the\s+)?(?:model|ai|llm|assistant)\s+(?:get|see|receive))\b[?.!]*$/i.test(raw)
  ) {
    return { type: "context" };
  }

  // ---------- Retrieval feedback ----------
  match = raw.match(
    /^(?:give|send|apply)\s+(?:(?:the)\s+)?(.+?)(?:\s+memory)?\s+(positive|negative)\s+feedback(?:\s+(\d+)\s*(?:times?|x))?[?.!]*$/i,
  );
  if (match && match[1] && match[2]) {
    return {
      type: "feedback",
      target: cleanTarget(match[1]),
      signal: match[2].toLowerCase() === "negative" ? "negative" : "positive",
      count: parseCount(match[3]),
    };
  }

  match = raw.match(
    /^(?:give|send|apply)\s+(positive|negative)\s+feedback(?:\s+(\d+)\s*(?:times?|x))?(?:\s+(?:on|for|to))?\s*(?:(?:the)\s+)?(.+?)(?:\s+memory)?[?.!]*$/i,
  );
  if (match && match[1] && match[3]) {
    return {
      type: "feedback",
      target: cleanTarget(match[3]),
      signal: match[1].toLowerCase() === "negative" ? "negative" : "positive",
      count: parseCount(match[2]),
    };
  }

  match = raw.match(
    /^(positive|negative)\s+feedback(?:\s+(\d+)\s*(?:times?|x))?(?:\s+(?:on|for|to))?\s*(?:(?:the)\s+)?(.+?)(?:\s+memory)?[?.!]*$/i,
  );
  if (match && match[1] && match[3]) {
    return {
      type: "feedback",
      target: cleanTarget(match[3]),
      signal: match[1].toLowerCase() === "negative" ? "negative" : "positive",
      count: parseCount(match[2]),
    };
  }

  match = raw.match(
    /^(?:reward|reinforce|boost|upvote)\s+(?:(?:the)\s+)?(.+?)(?:\s+memory)?(?:\s+(\d+)\s*(?:times?|x))?[?.!]*$/i,
  );
  if (match && match[1]) {
    return {
      type: "feedback",
      target: cleanTarget(match[1]),
      signal: "positive",
      count: parseCount(match[2]),
    };
  }

  match = raw.match(
    /^(?:penalize|penalise|punish|downvote|demote)\s+(?:(?:the)\s+)?(.+?)(?:\s+memory)?(?:\s+(\d+)\s*(?:times?|x))?[?.!]*$/i,
  );
  if (match && match[1]) {
    return {
      type: "feedback",
      target: cleanTarget(match[1]),
      signal: "negative",
      count: parseCount(match[2]),
    };
  }

  // ---------- Outcome verification layer ----------
  match = raw.match(
    /^(?:record|log|make|create|register)\s+(?:a\s+)?decision\s*[:\-]?\s*(?:to\s+)?(.+)$/i,
  );
  if (match && match[1]) {
    let choice = match[1].trim();
    let confidence: number | undefined;
    const confMatch = choice.match(
      /^(.*?)(?:\s+with\s+(\d{1,3})\s*(?:%|percent)\s+confidence|\s*\((\d{1,3})%\))[?.!]*$/i,
    );
    if (confMatch) {
      choice = (confMatch[1] || "").trim();
      const value = Number(confMatch[2] ?? confMatch[3]);
      if (Number.isFinite(value) && value >= 0 && value <= 100) {
        confidence = value / 100;
      }
    }
    choice = cleanName(choice);
    if (choice) return { type: "decision", choice, confidence };
  }

  match = raw.match(
    /^(?:attach|record|log|add)\s+(?:an?\s+)?action\s*[:\-]\s*(.+)$/i,
  );
  if (match && match[1]) {
    const rest = cleanName(match[1]);
    const colon = rest.indexOf(":");
    let kind = "action";
    let detail = rest;
    if (colon > 0) {
      kind = rest.slice(0, colon).trim() || "action";
      detail = rest.slice(colon + 1).trim() || rest;
    }
    return { type: "action", kind, detail };
  }

  match = raw.match(/^(?:record|log)\s+(?:an?\s+)?outcome\s*[:\-]\s*(.+)$/i);
  if (match && match[1]) {
    const parsed = parseOutcome(match[1]);
    return {
      type: "outcome",
      success: parsed.success,
      note: parsed.note,
      profit: parsed.profit,
    };
  }

  if (
    /^(?:show|list|view|inspect|get)\s+(?:the\s+|my\s+|all\s+)?(?:ovl(?:\s+decisions?)?|decisions?|decision\s+log|outcome\s+verification\s+layer|outcome\s+layer)\b/i.test(raw) ||
    /^(?:decisions|ovl)$/i.test(raw)
  ) {
    return { type: "decisions" };
  }

  if (
    /^(?:show|list|view|inspect|get)\s+(?:the\s+|my\s+|all\s+)?(?:(?:memory|memory\s+score)\s+reliability|reliability|outcome\s+stats?|outcome\s+statistics)\b/i.test(raw) ||
    /^(?:reliability|outcome\s+stats?)$/i.test(raw)
  ) {
    return { type: "reliability" };
  }

  // ---------- Consolidation ----------
  if (
    /^(?:summarize|summarise|consolidate|compact)(?:\s+(?:the\s+|this\s+|our\s+)?(?:conversation|session|memory|chat|now|everything|context))*[?.!]*$/i.test(raw) ||
    /^(?:trigger|run|create|make|do)\s+(?:a\s+)?(?:summary|consolidation)(?:\s+now)?[?.!]*$/i.test(raw)
  ) {
    return { type: "summarize" };
  }

  if (
    /^(?:show|list|view|inspect|display|get)\s+(?:the\s+|my\s+|all\s+)?(?:conversation\s+|memory\s+|latest\s+)?(?:summaries|summary|consolidations?|consolidation\s+store)\b/i.test(raw) ||
    /^summaries$/i.test(raw)
  ) {
    return { type: "summaries" };
  }

  // ---------- History, checkpoints, diff ----------
  if (
    /^(?:show|list|view|inspect|get)\s+(?:the\s+|my\s+|all\s+)?checkpoints\b/i.test(raw) ||
    /^checkpoints$/i.test(raw)
  ) {
    return { type: "checkpoints" };
  }

  if (
    /^(?:create|make|save|take|add)\s+(?:a\s+)?checkpoint\b/i.test(raw)
  ) {
    let rest = raw
      .replace(/^(?:create|make|save|take|add)\s+(?:a\s+)?checkpoint\b/i, "")
      .trim();
    let atIndex: number | undefined;
    const atMatch = rest.match(/\bat\s+(?:index\s+)?(\d+)\b/i);
    if (atMatch) {
      atIndex = Number(atMatch[1]);
      rest = rest.replace(atMatch[0], " ").trim();
    }
    rest = rest
      .replace(/^(?:called|named)\b\s*/i, "")
      .replace(/^[:\-]\s*/, "")
      .trim()
      .replace(/[.!?]+$/g, "")
      .trim();
    return { type: "checkpoint", name: rest, atIndex };
  }

  match =
    raw.match(
      /^(?:(?:show|view|inspect|get|reconstruct)\s+)?(?:the\s+)?state\s+(?:at|from|for)\s+(?:the\s+)?checkpoint\s+(?:called\s+|named\s+)?(.+?)[?.!]*$/i,
    ) ||
    raw.match(
      /^(?:show|view|inspect|restore|open|reconstruct)\s+(?:the\s+)?checkpoint\s+(?:called\s+|named\s+)?(.+?)[?.!]*$/i,
    );
  if (match && match[1] && cleanName(match[1])) {
    return { type: "state", checkpoint: cleanName(match[1]) };
  }

  match =
    raw.match(
      /^(?:(?:show|view|inspect|get|reconstruct)\s+)?(?:the\s+)?state\s+(?:at|for)\s+(?:index\s+)?(\d+)\b[?.!]*$/i,
    ) ||
    raw.match(
      /^(?:(?:show|view|inspect|get|reconstruct)\s+)?(?:the\s+)?state\s+at\s+index\s+(\d+)\b/i,
    ) ||
    raw.match(
      /^what\s+did\s+(?:the\s+)?(?:session|memory|state)\s+look\s+like\s+at\s+(?:index\s+)?(\d+)\b/i,
    );
  if (match && match[1]) {
    return { type: "state", index: Number(match[1]) };
  }

  match =
    raw.match(
      /^(?:show\s+)?(?:the\s+)?diff(?:\s+from)?\s+(?:state\s+|index\s+)?(\d+)\s+(?:to|and)\s+(?:state\s+|index\s+)?(\d+)[?.!]*$/i,
    ) ||
    raw.match(
      /^(?:show\s+)?(?:the\s+)?diff\s+(?:between\s+)?(?:indices\s+|index\s+|states\s+)?(\d+)\s*(?:\.\.|to|-|and)\s*(?:index\s+|state\s+)?(\d+)[?.!]*$/i,
    ) ||
    raw.match(
      /^what\s+changed\s+between\s+(?:index\s+|state\s+)?(\d+)\s+and\s+(?:index\s+|state\s+)?(\d+)[?.!]*$/i,
    ) ||
    raw.match(
      /^(?:show\s+)?(?:the\s+)?diff\s+from\s+(?:index\s+|state\s+)?(\d+)\s+to\s+(?:index\s+|state\s+)?(\d+)[?.!]*$/i,
    );
  if (match && match[1] !== undefined && match[2] !== undefined) {
    return { type: "diff", from: Number(match[1]), to: Number(match[2]) };
  }

  if (
    /^(?:show|view|inspect|list|display|get)\s+(?:the\s+|my\s+)?(?:session\s+|raft\s+|log\s+)?history\b[?.!]*$/i.test(raw) ||
    /^(?:session\s+)?history$/i.test(raw) ||
    /^what(?:'s| is)\s+(?:the\s+)?(?:session\s+|raft\s+)?history\b/i.test(raw)
  ) {
    return { type: "history" };
  }

  // ---------- Metrics and configuration ----------
  if (
    /^(?:show|view|inspect|display|scrape|read|get|dump)\s+(?:the\s+|my\s+)?(?:prometheus\s+|engine\s+|substrate\s+)?metrics\b[?.!]*$/i.test(raw) ||
    /^(?:prometheus\s+)?metrics$/i.test(raw)
  ) {
    return { type: "metrics" };
  }

  if (
    /^(?:show|view|inspect|display|get)\s+(?:the\s+|my\s+)?(?:providers?|configuration|config|models?|server\s+info|info)\b[?.!]*$/i.test(raw) ||
    /^what\s+(?:models?|providers?)\s+(?:are|am\s+i)\b/i.test(raw)
  ) {
    return { type: "info" };
  }

  return { type: "chat", question: raw, compare: false };
}

export function intentLabel(intent: PromptIntent): string {
  switch (intent.type) {
    case "chat":
      return intent.compare ? "Compare memory vs no memory" : "Chat";
    case "search":
      return "Memory search";
    case "context":
      return "Context assembly";
    case "pinFact":
      return "Core memory";
    case "share":
    case "private":
      return "Session visibility";
    case "graph":
    case "entity":
    case "path":
    case "sources":
    case "conflicts":
      return "Knowledge graph";
    case "feedback":
    case "decision":
    case "action":
    case "outcome":
    case "decisions":
    case "reliability":
      return "Learning loop";
    case "summarize":
    case "summaries":
      return "Consolidation";
    case "checkpoint":
    case "checkpoints":
    case "state":
    case "diff":
    case "history":
      return "History";
    case "metrics":
    case "info":
      return "Runtime";
    case "clusterStatus":
    case "clusterLogs":
    case "stopLeader":
    case "restartLeader":
    case "stopNode":
    case "startNode":
    case "restartNode":
    case "resetCluster":
    case "replicationCheck":
    case "sendFollower":
      return "Cluster";
    case "newSession":
    case "deleteSession":
      return "Session";
    case "help":
      return "Guide";
  }
}

export function describeIntent(intent: PromptIntent): string {
  // Keeps the union exhaustively checked at compile time if extended later.
  const labels: Record<PromptIntent["type"], string> = {
    help: "Guide",
    chat: "Chat",
    search: "Search",
    context: "Context",
    graph: "Graph",
    entity: "Entity",
    path: "Path",
    sources: "Sources",
    conflicts: "Conflicts",
    share: "Share",
    private: "Private",
    feedback: "Feedback",
    decision: "Decision",
    action: "Action",
    outcome: "Outcome",
    decisions: "Decisions",
    reliability: "Reliability",
    summarize: "Summarize",
    summaries: "Summaries",
    checkpoint: "Checkpoint",
    checkpoints: "Checkpoints",
    state: "State",
    diff: "Diff",
    history: "History",
    metrics: "Metrics",
    info: "Info",
    clusterStatus: "Cluster",
    clusterLogs: "Logs",
    stopLeader: "Stop leader",
    restartLeader: "Restart leader",
    stopNode: "Stop node",
    startNode: "Start node",
    restartNode: "Restart node",
    resetCluster: "Reset cluster",
    replicationCheck: "Replication",
    sendFollower: "Follower write",
    newSession: "New session",
    deleteSession: "Delete session",
    pinFact: "Core fact",
  };
  return labels[intent.type] || intent.type;
}

// Used by the dev-only route check.
export function normalizePrompt(input: string): string {
  return input.trim().replace(/\s+/g, " ").toLowerCase();
}
