/// <reference types="bun-types" />
/**
 * Substrate playground runner.
 *
 * Starts a real three-node Raft cluster on ports 3200-3202 (gRPC 9201-9203),
 * exposes local cluster controls on 127.0.0.1:3199, and makes sure the web app
 * is serving on http://localhost:3100. All inference uses the real providers
 * configured in apps/api/.env. There is no mock fallback unless the operator
 * explicitly passes --allow-mock.
 */
import { existsSync, mkdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { createConnection } from "node:net";
import { join, resolve } from "node:path";
import { spawn, spawnSync, type Subprocess } from "bun";
import readline from "node:readline";

const repoRoot = resolve(import.meta.dir, "..");
const apiDir = join(repoRoot, "apps", "api");
const webDir = join(repoRoot, "apps", "web");
const envPath = join(apiDir, ".env");
const envExamplePath = join(apiDir, ".env.example");
const stateDir = join(repoRoot, ".playground");
const raftDir = join(stateDir, "raft");

const CONTROL_PORT = 3199;
const WEB_PORT = 3100;
const NODE_PORTS = [3200, 3201, 3202];
const GRPC_PORTS = [9201, 9202, 9203];
const HTTP_PEERS = "1:http://127.0.0.1:3200,2:http://127.0.0.1:3201,3:http://127.0.0.1:3202";
const PLAYGROUND_URL = `http://localhost:${WEB_PORT}/playground`;

const args = new Set(process.argv.slice(2));
const allowMock = args.has("--allow-mock") || process.env.PLAYGROUND_ALLOW_MOCK === "1";
const noOpen = args.has("--no-open");

type LogEntry = { at: string; node: string; line: string };

const logs: LogEntry[] = [];
function log(node: string, line: string) {
  const entry = { at: new Date().toISOString(), node, line };
  logs.push(entry);
  if (logs.length > 400) logs.splice(0, logs.length - 400);
  const stamp = entry.at.slice(11, 19);
  console.log(`[${stamp}] [${node}] ${line}`);
}

function parseEnv(content: string): Record<string, string> {
  const out: Record<string, string> = {};
  for (const raw of content.split(/\r?\n/)) {
    const line = raw.trim();
    if (!line || line.startsWith("#")) continue;
    const idx = line.indexOf("=");
    if (idx <= 0) continue;
    const key = line.slice(0, idx).trim();
    let value = line.slice(idx + 1).trim();
    if (
      (value.startsWith('"') && value.endsWith('"')) ||
      (value.startsWith("'") && value.endsWith("'"))
    ) {
      value = value.slice(1, -1);
    }
    out[key] = value;
  }
  return out;
}

function readEnvFile(): Record<string, string> {
  if (!existsSync(envPath)) return {};
  return parseEnv(readFileSync(envPath, "utf8"));
}

function writeEnvValues(updates: Record<string, string>) {
  let content = existsSync(envPath)
    ? readFileSync(envPath, "utf8")
    : existsSync(envExamplePath)
      ? readFileSync(envExamplePath, "utf8")
      : "";
  const done = new Set<string>();
  const lines = content.split(/\r?\n/).map((line) => {
    const match = line.match(/^\s*([A-Za-z_][A-Za-z0-9_]*)\s*=/);
    if (match && Object.prototype.hasOwnProperty.call(updates, match[1]!)) {
      done.add(match[1]!);
      return `${match[1]}=${updates[match[1]!]}`;
    }
    return line;
  });
  for (const [key, value] of Object.entries(updates)) {
    if (!done.has(key)) lines.push(`${key}=${value}`);
  }
  writeFileSync(envPath, lines.join("\n").replace(/\n*$/, "\n"), "utf8");
}

function effectiveEnv(): Record<string, string> {
  return { ...process.env, ...readEnvFile() } as Record<string, string>;
}

function realProviderState(env: Record<string, string>): {
  ready: boolean;
  problems: string[];
} {
  const problems: string[] = [];
  const components: Array<{ key: string; label: string; kind: string }> = [
    { key: "EMBEDDING_PROVIDER", label: "embeddings", kind: (env.EMBEDDING_PROVIDER || "mock").trim().toLowerCase() },
    { key: "KNOWLEDGE_EXTRACTOR", label: "knowledge extractor", kind: (env.KNOWLEDGE_EXTRACTOR || "mock").trim().toLowerCase() },
    { key: "SUMMARIZER", label: "summarizer", kind: (env.SUMMARIZER || "mock").trim().toLowerCase() },
  ];
  for (const c of components) {
    if (c.kind === "mock") {
      problems.push(`${c.label} is set to mock (${c.key})`);
      continue;
    }
    if (c.kind !== "gemini" && c.kind !== "openai") {
      problems.push(`${c.label} has unsupported provider "${c.kind}"`);
      continue;
    }
    const baseKey = c.kind === "gemini" ? env.GEMINI_API_KEY : env.OPENAI_API_KEY;
    const roleKey = c.label === "embeddings" ? env.EMBEDDING_API_KEY : env.CHAT_API_KEY;
    if (!(roleKey || baseKey || "").trim()) {
      problems.push(
        `${c.label} uses ${c.kind} but ${c.kind === "gemini" ? "GEMINI_API_KEY" : "OPENAI_API_KEY"} is empty`,
      );
    }
  }
  return { ready: problems.length === 0, problems };
}

function ask(question: string): Promise<string> {
  const rl = readline.createInterface({ input: process.stdin, output: process.stdout });
  return new Promise((resolveAnswer) => {
    rl.question(question, (answer) => {
      rl.close();
      resolveAnswer(answer.trim());
    });
  });
}

function askHidden(question: string): Promise<string> {
  return new Promise((resolveAnswer) => {
    const stdin = process.stdin;
    const stdout = process.stdout;
    stdout.write(question);
    if (!stdin.isTTY) {
      let buf = "";
      const onData = (chunk: Buffer | string) => {
        buf += chunk.toString();
        const newline = buf.search(/\r?\n/);
        if (newline >= 0) {
          stdin.off("data", onData);
          stdin.pause();
          resolveAnswer(buf.slice(0, newline).trim());
        }
      };
      stdin.resume();
      stdin.on("data", onData);
      return;
    }
    let value = "";
    let settled = false;
    const cleanup = () => {
      stdin.off("data", onData);
      if (stdin.isTTY) stdin.setRawMode(false);
      stdin.pause();
    };
    const onData = (chunk: Buffer | string) => {
      if (settled) return;
      for (const c of chunk.toString()) {
        if (c === "\r" || c === "\n") {
          settled = true;
          stdout.write("\n");
          cleanup();
          resolveAnswer(value.trim());
          return;
        }
        if (c === "\u0003") {
          settled = true;
          stdout.write("\n");
          cleanup();
          process.exit(130);
        }
        if (c === "\u007f" || c === "\b") {
          value = value.slice(0, -1);
        } else if (c >= " ") {
          value += c;
        }
      }
    };
    stdin.setRawMode(true);
    stdin.resume();
    stdin.setEncoding("utf8");
    stdin.on("data", onData);
  });
}

async function ensureRealProviders(): Promise<void> {
  let env = effectiveEnv();
  let state = realProviderState(env);
  if (state.ready) return;
  if (allowMock) {
    console.log("WARNING: starting with mock or incomplete providers because --allow-mock was passed.");
    for (const p of state.problems) console.log("  - " + p);
    return;
  }
  console.log("");
  console.log("The playground is for real models only. Current apps/api/.env is not ready:");
  for (const p of state.problems) console.log("  - " + p);
  console.log("");
  if (!process.stdin.isTTY) {
    console.log("Set these in apps/api/.env and run `bun run playground` again:");
    console.log("  EMBEDDING_PROVIDER=gemini");
    console.log("  KNOWLEDGE_EXTRACTOR=gemini");
    console.log("  SUMMARIZER=gemini");
    console.log("  GEMINI_API_KEY=<your key>");
    process.exit(1);
  }
  const configure = await ask(
    "Configure Gemini in apps/api/.env now? Type y to continue, or n to edit the file yourself: ",
  );
  if (!/^y(es)?$/i.test(configure)) {
    console.log("No changes made. Edit apps/api/.env and run `bun run playground` again.");
    process.exit(1);
  }
  const key = await askHidden("Paste GEMINI_API_KEY (input hidden): ");
  if (!key) {
    console.log("No key entered. Edit apps/api/.env and run `bun run playground` again.");
    process.exit(1);
  }
  writeEnvValues({
    EMBEDDING_PROVIDER: "gemini",
    KNOWLEDGE_EXTRACTOR: "gemini",
    SUMMARIZER: "gemini",
    GEMINI_API_KEY: key,
  });
  env = effectiveEnv();
  state = realProviderState(env);
  if (!state.ready) {
    console.log("Still not ready:");
    for (const p of state.problems) console.log("  - " + p);
    process.exit(1);
  }
  console.log("Saved real Gemini provider settings to apps/api/.env (gitignored).");
}

type NodeProcess = {
  id: number;
  port: number;
  grpcPort: number;
  dbPath: string;
  proc: Subprocess | null;
  pid: number | null;
};

const nodes: NodeProcess[] = NODE_PORTS.map((port, index) => ({
  id: index + 1,
  port,
  grpcPort: GRPC_PORTS[index]!,
  dbPath: join(raftDir, `n${index + 1}.redb`),
  proc: null,
  pid: null,
}));

let webProc: Subprocess | null = null;
let webStartedByUs = false;
let controlServer: ReturnType<typeof Bun.serve> | null = null;
let shuttingDown = false;

function portInUse(port: number): Promise<boolean> {
  return new Promise((resolvePort) => {
    const socket = createConnection({ host: "127.0.0.1", port });
    const done = (value: boolean) => {
      socket.removeAllListeners();
      socket.destroy();
      resolvePort(value);
    };
    socket.setTimeout(350);
    socket.once("connect", () => done(true));
    socket.once("error", () => done(false));
    socket.once("timeout", () => done(false));
  });
}

async function fetchText(url: string, timeoutMs = 1200): Promise<string | null> {
  try {
    const res = await fetch(url, { signal: AbortSignal.timeout(timeoutMs) });
    if (!res.ok) return null;
    return await res.text();
  } catch {
    return null;
  }
}

async function fetchJson<T>(url: string, timeoutMs = 1500): Promise<T | null> {
  try {
    const res = await fetch(url, { signal: AbortSignal.timeout(timeoutMs) });
    if (!res.ok) return null;
    return (await res.json()) as T;
  } catch {
    return null;
  }
}

function pumpStream(
  stream: ReadableStream<Uint8Array> | null,
  nodeLabel: string,
) {
  if (!stream) return;
  void (async () => {
    const reader = stream.getReader();
    const decoder = new TextDecoder();
    let buf = "";
    try {
      for (;;) {
        const { value, done } = await reader.read();
        if (done) break;
        buf += decoder.decode(value, { stream: true });
        const lines = buf.split(/\r?\n/);
        buf = lines.pop() ?? "";
        for (const line of lines) {
          const trimmed = line.trim();
          if (trimmed) log(nodeLabel, trimmed);
        }
      }
      const rest = buf.trim();
      if (rest) log(nodeLabel, rest);
    } catch {
      // stream closed when process exits
    }
  })();
}

function baseChildEnv(): Record<string, string> {
  const env = effectiveEnv();
  return {
    ...env,
    CONSOLIDATION_THRESHOLD: env.CONSOLIDATION_THRESHOLD || "4",
    CONSOLIDATION_TARGET_WINDOW: env.CONSOLIDATION_TARGET_WINDOW || "2",
  };
}

function childEnvFor(node: NodeProcess): Record<string, string> {
  const peers = nodes
    .filter((n) => n.id !== node.id)
    .map((n) => `${n.id}:127.0.0.1:${n.grpcPort}`)
    .join(",");
  return {
    ...baseChildEnv(),
    PORT: String(node.port),
    NODE_ID: String(node.id),
    RAFT_ADDR: `127.0.0.1:${node.grpcPort}`,
    RAFT_DB_PATH: node.dbPath.replace(/\\/g, "/"),
    CLUSTER_PEERS: peers,
    CLUSTER_HTTP_PEERS: HTTP_PEERS,
  };
}

async function waitHealth(node: NodeProcess, timeoutMs = 20000): Promise<boolean> {
  const deadline = Date.now() + timeoutMs;
  while (Date.now() < deadline) {
    if (!node.proc) return false;
    const body = await fetchText(`http://127.0.0.1:${node.port}/health`, 600);
    if (body !== null) return true;
    await new Promise((r) => setTimeout(r, 150));
  }
  return false;
}

async function startNode(node: NodeProcess): Promise<boolean> {
  if (node.proc) return true;
  mkdirSync(raftDir, { recursive: true });
  const label = `node ${node.id}`;
  log("runner", `starting ${label} on :${node.port} (gRPC :${node.grpcPort})`);
  const proc = spawn(["bun", "src/index.ts"], {
    cwd: apiDir,
    env: childEnvFor(node),
    stdout: "pipe",
    stderr: "pipe",
  });
  node.proc = proc;
  node.pid = proc.pid;
  pumpStream(proc.stdout as ReadableStream<Uint8Array> | null, label);
  pumpStream(proc.stderr as ReadableStream<Uint8Array> | null, label);
  void proc.exited.then((code) => {
    if (node.proc === proc) {
      node.proc = null;
      node.pid = null;
      log(label, `process exited (code ${code})`);
    }
  });
  const healthy = await waitHealth(node);
  if (!healthy) {
    log("runner", `${label} did not become healthy in time`);
    await stopNode(node);
    return false;
  }
  log("runner", `${label} healthy on :${node.port}`);
  return true;
}

async function stopNode(node: NodeProcess): Promise<void> {
  const proc = node.proc;
  if (!proc) return;
  const label = `node ${node.id}`;
  log("runner", `stopping ${label} (pid ${proc.pid})`);
  try {
    proc.kill();
  } catch {
    // process already gone
  }
  const exited = await Promise.race([
    proc.exited.then(() => true),
    new Promise<boolean>((resolveWait) => setTimeout(() => resolveWait(false), 5000)),
  ]);
  if (!exited) {
    try {
      if (process.platform === "win32") {
        spawnSync(["taskkill", "/PID", String(proc.pid), "/T", "/F"], {
          stdout: "ignore",
          stderr: "ignore",
        });
      } else {
        process.kill(proc.pid, "SIGKILL");
      }
    } catch {
      // ignore, wait below
    }
    await Promise.race([
      proc.exited,
      new Promise((resolveWait) => setTimeout(resolveWait, 2500)),
    ]);
  }
  if (node.proc === proc) {
    node.proc = null;
    node.pid = null;
  }
  // Give the OS a moment to release redb handles on the SQLite log file.
  await new Promise((r) => setTimeout(r, 200));
}

async function stopAllNodes(): Promise<void> {
  await Promise.all(nodes.map((node) => stopNode(node)));
}

async function startAllNodes(): Promise<boolean> {
  const results = await Promise.all(nodes.map((node) => startNode(node)));
  return results.every(Boolean);
}

async function resetCluster(): Promise<boolean> {
  log("runner", "resetting cluster data");
  await stopAllNodes();
  rmSync(raftDir, { recursive: true, force: true });
  mkdirSync(raftDir, { recursive: true });
  return startAllNodes();
}

async function waitForWeb(timeoutMs = 90000): Promise<boolean> {
  const deadline = Date.now() + timeoutMs;
  while (Date.now() < deadline) {
    try {
      const res = await fetch(`http://127.0.0.1:${WEB_PORT}/`, {
        signal: AbortSignal.timeout(1500),
      });
      if (res.status < 500) return true;
    } catch {
      // not up yet
    }
    await new Promise((r) => setTimeout(r, 400));
  }
  return false;
}

async function ensureWeb(): Promise<void> {
  if (await waitForWeb(1200)) {
    log("runner", `using existing web app on http://localhost:${WEB_PORT}`);
    return;
  }
  log("runner", `starting web app on http://localhost:${WEB_PORT}`);
  const proc = spawn(["bun", "run", "dev"], {
    cwd: webDir,
    stdout: "pipe",
    stderr: "pipe",
  });
  webProc = proc;
  webStartedByUs = true;
  pumpStream(proc.stdout as ReadableStream<Uint8Array> | null, "web");
  pumpStream(proc.stderr as ReadableStream<Uint8Array> | null, "web");
  void proc.exited.then((code) => {
    if (webProc === proc) {
      webProc = null;
      if (!shuttingDown) log("web", `process exited (code ${code})`);
    }
  });
  const up = await waitForWeb();
  if (!up) throw new Error("web app did not start on port 3100");
  // Warm the playground route so the first browser load compiles faster.
  try {
    await fetch(`${PLAYGROUND_URL}`, { signal: AbortSignal.timeout(120000) });
  } catch {
    // warm-up is best effort
  }
}

async function stopWeb(): Promise<void> {
  if (!webStartedByUs || !webProc) return;
  const proc = webProc;
  webProc = null;
  try {
    proc.kill();
  } catch {
    // ignore
  }
  await Promise.race([
    proc.exited,
    new Promise((resolveWait) => setTimeout(resolveWait, 4000)),
  ]);
  if (process.platform === "win32") {
    try {
      spawnSync(["taskkill", "/PID", String(proc.pid), "/T", "/F"], {
        stdout: "ignore",
        stderr: "ignore",
      });
    } catch {
      // ignore
    }
  }
}

function openBrowser(url: string) {
  try {
    if (process.platform === "win32") {
      spawn(["cmd", "/c", "start", "", url], { stdout: "ignore", stderr: "ignore" });
    } else if (process.platform === "darwin") {
      spawn(["open", url], { stdout: "ignore", stderr: "ignore" });
    } else {
      spawn(["xdg-open", url], { stdout: "ignore", stderr: "ignore" });
    }
  } catch {
    // browser open is best effort
  }
}

async function clusterStatus() {
  const statuses = await Promise.all(
    nodes.map(async (node) => {
      const running = node.proc !== null;
      const cluster = running
        ? await fetchJson<{
            node_id: number;
            role: string;
            leader_id: number | null;
            term: number;
            last_applied_index: number;
            members: Array<{ id: number; addr: string }>;
          }>(`http://127.0.0.1:${node.port}/cluster`, 900)
        : null;
      return {
        id: node.id,
        port: node.port,
        grpc_port: node.grpcPort,
        running,
        pid: node.pid,
        online: cluster !== null,
        cluster,
      };
    }),
  );
  let providers: unknown = null;
  for (const node of nodes) {
    if (!node.proc) continue;
    const info = await fetchJson<unknown>(`http://127.0.0.1:${node.port}/info`, 900);
    if (info) {
      providers = info;
      break;
    }
  }
  return {
    control_port: CONTROL_PORT,
    web_port: WEB_PORT,
    playground_url: PLAYGROUND_URL,
    nodes: statuses,
    providers,
    logs: logs.slice(-80),
    playground_config: {
      consolidation_threshold: baseChildEnv().CONSOLIDATION_THRESHOLD,
      consolidation_target_window: baseChildEnv().CONSOLIDATION_TARGET_WINDOW,
    },
  };
}

async function shutdown(code = 0): Promise<never> {
  if (shuttingDown) process.exit(code);
  shuttingDown = true;
  console.log("");
  log("runner", "shutting down playground");
  try {
    controlServer?.stop(true);
  } catch {
    // ignore
  }
  await stopWeb();
  await stopAllNodes();
  process.exit(code);
}

function jsonResponse(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "content-type": "application/json" },
  });
}

async function handleControl(req: Request): Promise<Response> {
  const url = new URL(req.url);
  const parts = url.pathname.split("/").filter(Boolean);
  const method = req.method.toUpperCase();

  if (method === "GET" && parts.length === 0) {
    return jsonResponse({ name: "substrate-playground", ok: true });
  }
  if (method === "GET" && parts[0] === "status" && parts.length === 1) {
    return jsonResponse(await clusterStatus());
  }
  if (method === "GET" && parts[0] === "logs" && parts.length === 1) {
    return jsonResponse({ logs: logs.slice(-200) });
  }
  if (method === "POST" && parts[0] === "nodes" && parts.length === 3) {
    const id = Number(parts[1]);
    const node = nodes.find((n) => n.id === id);
    if (!node) return jsonResponse({ error: "unknown node id" }, 400);
    const action = parts[2];
    if (action === "stop") {
      await stopNode(node);
      return jsonResponse({ ok: true, node: node.id, state: "stopped" });
    }
    if (action === "start") {
      const ok = await startNode(node);
      return jsonResponse({ ok, node: node.id, state: ok ? "started" : "failed" }, ok ? 200 : 500);
    }
    if (action === "restart") {
      await stopNode(node);
      const ok = await startNode(node);
      return jsonResponse({ ok, node: node.id, state: ok ? "restarted" : "failed" }, ok ? 200 : 500);
    }
    return jsonResponse({ error: "unknown node action" }, 404);
  }
  if (method === "POST" && parts[0] === "reset" && parts.length === 1) {
    const ok = await resetCluster();
    return jsonResponse({ ok }, ok ? 200 : 500);
  }
  if (method === "POST" && parts[0] === "shutdown" && parts.length === 1) {
    setTimeout(() => void shutdown(0), 50);
    return jsonResponse({ ok: true });
  }
  return jsonResponse({ error: "not found" }, 404);
}

async function main() {
  if (process.stdout.isTTY) console.log("");

  await ensureRealProviders();

  mkdirSync(raftDir, { recursive: true });

  const busyPorts: number[] = [];
  for (const port of [CONTROL_PORT, ...NODE_PORTS, ...GRPC_PORTS]) {
    if (await portInUse(port)) busyPorts.push(port);
  }
  if (busyPorts.length > 0) {
    console.error(
      `Ports already in use: ${busyPorts.join(", ")}. Stop any old playground cluster or free those ports and run again.`,
    );
    process.exit(1);
  }

  controlServer = Bun.serve({
    hostname: "127.0.0.1",
    port: CONTROL_PORT,
    fetch: handleControl,
  });

  try {
    const ok = await startAllNodes();
    if (!ok) throw new Error("one or more cluster nodes failed to start");
    await ensureWeb();
  } catch (error) {
    console.error(error instanceof Error ? error.message : String(error));
    await shutdown(1);
  }

  const env = effectiveEnv();
  console.log("");
  console.log("Substrate playground is ready");
  console.log(`  Open: ${PLAYGROUND_URL}`);
  console.log(`  Cluster control: http://127.0.0.1:${CONTROL_PORT}/status`);
  console.log(
    `  Providers: embeddings=${env.EMBEDDING_PROVIDER || "mock"}, extractor=${env.KNOWLEDGE_EXTRACTOR || "mock"}, summarizer=${env.SUMMARIZER || "mock"}`,
  );
  console.log("  Press Ctrl+C to stop the playground (stops the cluster it started).");
  console.log("");

  if (!noOpen) openBrowser(PLAYGROUND_URL);

  await new Promise(() => {
    // keep the process alive until shutdown
  });
}

process.on("SIGINT", () => void shutdown(0));
process.on("SIGTERM", () => void shutdown(0));

await main();
