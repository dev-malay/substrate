import type { Metadata } from "next";
import type { ReactNode } from "react";
import Link from "next/link";
import { CodeBlock } from "../../components/code-block";
import { CodeTabs, type CodeTab } from "../../components/code-tabs";
import { AlertIcon, CheckIcon } from "../../components/icons";

export const metadata: Metadata = {
  title: "Demo",
  description:
    "A complete, copy-paste walkthrough of Substrate: create a session, pin facts, assemble context, teach retrieval, build a knowledge graph, share memory, and close the outcome loop.",
};

const toc = [
  { id: "step-1", n: "01", title: "Check your tools" },
  { id: "step-2", n: "02", title: "Open the project" },
  { id: "step-3", n: "03", title: "Install dependencies" },
  { id: "step-4", n: "04", title: "Start the API" },
  { id: "step-5", n: "05", title: "Verify the server" },
  { id: "step-6", n: "06", title: "Create a session" },
  { id: "step-7", n: "07", title: "Pin a core fact" },
  { id: "step-8", n: "08", title: "Teach it about Alice" },
  { id: "step-9", n: "09", title: "Ask a question" },
  { id: "step-10", n: "10", title: "Inspect recall" },
  { id: "step-11", n: "11", title: "Assemble context" },
  { id: "step-12", n: "12", title: "Give feedback" },
  { id: "step-13", n: "13", title: "Confirm the learning" },
  { id: "step-14", n: "14", title: "Build a knowledge graph" },
  { id: "step-15", n: "15", title: "Share global memory" },
  { id: "step-16", n: "16", title: "Add a second agent" },
  { id: "step-17", n: "17", title: "Inspect shared knowledge" },
  { id: "step-18", n: "18", title: "Close the outcome loop" },
  { id: "step-19", n: "19", title: "Read the metrics" },
  { id: "step-20", n: "20", title: "Clean up and stop" },
];

const labs = [
  { id: "lab-compaction", n: "A", title: "Compaction & summaries" },
  { id: "lab-cluster", n: "B", title: "Three-node cluster & time travel" },
  { id: "lab-openai", n: "C", title: "Real semantic embeddings" },
  { id: "lab-benchmark", n: "D", title: "Run the precision benchmark" },
];

function ShellTabs({ win, unix }: { win: string; unix: string }) {
  const tabs: [CodeTab, CodeTab] = [
    { label: "Windows", codeLabel: "Terminal · PowerShell", code: win },
    { label: "macOS · Linux", codeLabel: "Terminal · Bash", code: unix },
  ];
  return <CodeTabs tabs={tabs} />;
}

function Step({
  id,
  num,
  title,
  children,
}: {
  id: string;
  num: string;
  title: string;
  children: ReactNode;
}) {
  return (
    <section className="step" id={id}>
      <div className="group-head">
        <span className="group-num">{num}</span>
        <h2 className="group-title">{title}</h2>
      </div>
      <div className="step-body">{children}</div>
    </section>
  );
}

function Lab({
  id,
  num,
  title,
  time,
  children,
}: {
  id: string;
  num: string;
  title: string;
  time: string;
  children: ReactNode;
}) {
  return (
    <section className="lab" id={id}>
      <div className="group-head">
        <span className="group-num">{num}</span>
        <h2 className="group-title">{title}</h2>
        <span className="lab-tag">{time}</span>
      </div>
      <div className="step-body">{children}</div>
    </section>
  );
}

function Success({ children }: { children: ReactNode }) {
  return (
    <div className="note note-success">
      <span className="note-icon">
        <CheckIcon size={14} />
      </span>
      <div className="note-body">{children}</div>
    </div>
  );
}

function Warn({ children }: { children: ReactNode }) {
  return (
    <div className="note note-warn">
      <span className="note-icon">
        <AlertIcon />
      </span>
      <div className="note-body">{children}</div>
    </div>
  );
}

function Why({ children }: { children: ReactNode }) {
  return (
    <div className="why">
      <b>Why it matters</b>
      {children}
    </div>
  );
}

function Output({ code }: { code: string }) {
  return <CodeBlock code={code} label="Expected output" output />;
}

export default function DemoPage() {
  return (
    <main className="page-main-narrow" id="main">
      <p className="page-eyebrow">Demo — guided walkthrough</p>
      <h1 className="page-title">From zero to verified memory, step by step.</h1>
      <p className="page-intro">
        This walkthrough runs the real Substrate API on your computer. There is
        no cloud account, no database to install, and no API key. You will
        create a session, pin facts that never get forgotten, assemble a
        token-budgeted prompt, teach retrieval with feedback, build a knowledge
        graph, merge shared memory, and close the loop with a real outcome.
      </p>
      <div className="page-meta">
        <span className="meta-pill">
          <span className="dot" aria-hidden="true" />
          20 steps
        </span>
        <span className="meta-pill">about 20–30 minutes</span>
        <span className="meta-pill">no API key</span>
        <span className="meta-pill">copy-paste ready</span>
      </div>

      <nav className="toc" aria-label="Demo steps">
        <div className="toc-head">
          <span className="toc-title">Walkthrough</span>
          <span className="toc-count">20 steps · 4 optional labs</span>
        </div>
        <div className="toc-grid">
          {toc.map((item) => (
            <a href={`#${item.id}`} key={item.id}>
              <span className="n">{item.n}</span>
              <span>{item.title}</span>
            </a>
          ))}
        </div>
      </nav>

      <section className="anchor-section" id="before-you-start">
        <div className="group-head mt-12">
          <span className="group-num">00</span>
          <h2 className="group-title">Before you start</h2>
        </div>
        <p className="group-lede">
          You need four things and two terminal windows. A terminal is just the
          app where you type commands. You will type in one window and let the
          server run in the other.
        </p>
        <div className="preflight-grid">
          <div className="callout">
            <h3>What you need</h3>
            <ul className="checklist">
              <li>
                <b>Bun 1.3 or newer</b> — runs the API.
              </li>
              <li>
                <b>A terminal</b> — PowerShell on Windows, Terminal on macOS or
                Linux.
              </li>
              <li>
                <b>Your local copy of Substrate</b> — the folder with{" "}
                <code>package.json</code>.
              </li>
              <li>
                <b>About 30 minutes</b> — no prior Substrate knowledge.
              </li>
            </ul>
          </div>
          <div className="callout">
            <h3>Two terminals</h3>
            <ul className="checklist">
              <li>
                <b>Terminal 1 (server):</b> starts the API on port 3000. Leave
                it running.
              </li>
              <li>
                <b>Terminal 2 (requests):</b> runs every command marked
                Terminal.
              </li>
              <li>
                Keep Terminal 2 open for the whole walkthrough; the commands
                save your session id in a variable.
              </li>
              <li>
                If you close Terminal 2, start again at step 6.
              </li>
            </ul>
          </div>
          <div className="callout">
            <h3>Words you will see</h3>
            <ul className="checklist">
              <li>
                <b>Session</b> — one private memory namespace.
              </li>
              <li>
                <b>Endpoint</b> — a URL that does a job on the server.
              </li>
              <li>
                <b>JSON</b> — structured text like{" "}
                <code>{'{"role":"user"}'}</code>.
              </li>
              <li>
                <b>Context</b> — the exact prompt text an AI model would read.
              </li>
            </ul>
          </div>
        </div>
        <div className="note mt-8">
          <span className="note-icon">
            <AlertIcon />
          </span>
          <div className="note-body">
            <b>Everything is local and disposable.</b> Single-mode data lives in
            memory only. Stopping the API erases every session, vector, graph
            edge, and learned score. That is intentional: you can restart from a
            clean slate at any time. Mock embeddings are deterministic and free,
            so repeated runs behave the same way.
          </div>
        </div>
      </section>

      <div className="steps">
        <Step id="step-1" num="01" title="Check your tools">
          <p>
            First confirm Bun is installed. Bun is the runtime that starts the
            API and runs the benchmark later. It is a single program — you do
            not need Node.js.
          </p>
          <ShellTabs win={`bun --version`} unix={`bun --version`} />
          <Success>
            You should see a version number such as <code>1.3.14</code> or
            newer. If the command is not found, install Bun, then close and
            reopen the terminal.
          </Success>
          <details className="trouble">
            <summary>Bun is not installed</summary>
            <div className="trouble-body">
              <p>
                Run the installer for your system, then reopen the terminal and
                repeat <code>bun --version</code>.
              </p>
              <ShellTabs
                win={`powershell -c "irm bun.sh/install.ps1 | iex"`}
                unix={`curl -fsSL https://bun.sh/install | bash`}
              />
            </div>
          </details>
        </Step>

        <Step id="step-2" num="02" title="Open the project">
          <p>
            Move into the folder that contains the Substrate code. The examples
            below use the current location of the project on this machine.
            Adjust the path if you cloned it somewhere else.
          </p>
          <ShellTabs
            win={`cd "E:\\workstuff\\substrate"\nGet-ChildItem`}
            unix={`cd ~/substrate\nls`}
          />
          <Success>
            You should see <code>apps</code>, <code>packages</code>, and{" "}
            <code>package.json</code>. If you see a “path not found” error, the
            folder is somewhere else — use your file manager to find the folder
            containing <code>package.json</code>, then <code>cd</code> to it.
          </Success>
        </Step>

        <Step id="step-3" num="03" title="Install dependencies">
          <p>
            Install the small set of packages the API and website need. This is
            a one-time step and usually takes under a minute.
          </p>
          <ShellTabs win={`bun install`} unix={`bun install`} />
          <Success>
            Bun reports that packages were installed or that the lockfile is up
            to date. You can safely run this command again later.
          </Success>
          <Why>
            Substrate uses Bun&apos;s built-in HTTP server, SQLite driver, and
            test runner. The API has no web framework: its declared dependencies
            are the gRPC libraries for cluster mode, plus two legacy packages
            the current source does not import.
          </Why>
        </Step>

        <Step id="step-4" num="04" title="Start the API">
          <p>
            Open <strong>Terminal 1</strong>. Start the API from its own folder.
            No environment variables are required for the default walkthrough:
            mock embeddings and the mock knowledge extractor are selected
            automatically.
          </p>
          <ShellTabs
            win={`cd "E:\\workstuff\\substrate\\apps\\api"\nbun src/index.ts`}
            unix={`cd ~/substrate/apps/api\nbun src/index.ts`}
          />
          <Success>
            The terminal prints <code>server running on 3000</code>. Leave this
            window open and do not type requests into it. The process is now
            listening at <code>http://localhost:3000</code>.
          </Success>
          <Why>
            Every write is accepted immediately and queued for background work.
            The mock embedding provider turns text into a deterministic vector
            locally, so there is no network call and no bill.
          </Why>
          <Warn>
            If port 3000 is already in use, something else is running there.
            Stop that process first. On Windows,{" "}
            <code>Get-NetTCPConnection -LocalPort 3000</code> shows the owning
            process. On macOS or Linux, <code>lsof -i :3000</code> does the same.
          </Warn>
        </Step>

        <Step id="step-5" num="05" title="Verify the server">
          <p>
            Open <strong>Terminal 2</strong>. This is where every remaining
            command goes. Ask the server for its health endpoint and show the
            response headers.
          </p>
          <ShellTabs
            win={`curl.exe -i http://localhost:3000/health`}
            unix={`curl -i http://localhost:3000/health`}
          />
          <Success>
            The first line reads <code>HTTP/1.1 200 OK</code>. The body is
            empty; a 200 with no content is the healthy response.
          </Success>
          <details className="trouble">
            <summary>The request cannot connect</summary>
            <div className="trouble-body">
              <p>
                Check Terminal 1. If it is not printing{" "}
                <code>server running on 3000</code>, the API is not up. If
                Terminal 1 shows a port error, stop the other process on port
                3000 and start the API again.
              </p>
            </div>
          </details>
        </Step>

        <Step id="step-6" num="06" title="Create a session">
          <p>
            A session is the isolation boundary for memory. Create one, save its
            id in a variable, and print the id. Every later command reuses that
            variable, so keep using this terminal window.
          </p>
          <ShellTabs
            win={`$BASE = "http://localhost:3000"\n$SESSION = Invoke-RestMethod -Method Post "$BASE/sessions" -ContentType "application/json" -Body '{"agent_id":"demo-agent"}'\n$SID = $SESSION.session_id\n$SID`}
            unix={`BASE="http://localhost:3000"\nSID=$(curl -s -X POST "$BASE/sessions" -H "Content-Type: application/json" -d '{"agent_id":"demo-agent"}' | bun -e 'const j = JSON.parse(await Bun.stdin.text()); process.stdout.write(j.session_id)')\necho "$SID"`}
          />
          <Success>
            You should see a UUID such as{" "}
            <code>6c7fafea-d93b-448d-a735-6e41f1de3d0f</code>. That value is
            your <code>$SID</code> (Windows) or <code>$SID</code> (macOS/Linux).
            The optional <code>agent_id</code> is stored for outcome statistics
            later.
          </Success>
          <Why>
            Vectors, facts, graph edges, summaries, checkpoints, and decisions
            are all scoped to this id. Two sessions can use the same words and
            still never see each other&apos;s memories.
          </Why>
          <details className="trouble">
            <summary>The id is empty or the command is malformed</summary>
            <div className="trouble-body">
              <p>
                Print the raw response to see what happened. On Windows, use{" "}
                <code>Invoke-WebRequest -UseBasicParsing</code> instead of{" "}
                <code>Invoke-RestMethod</code> and print{" "}
                <code>.Content</code>. On macOS or Linux, remove the{" "}
                <code>| bun -e ...</code> pipe. A healthy response is{" "}
                <code>{'{"session_id":"..."}'}</code>. The usual cause is a
                missing <code>Content-Type</code> header or a quote that was
                accidentally removed when copying.
              </p>
            </div>
          </details>
        </Step>

        <Step id="step-7" num="07" title="Pin a core fact">
          <p>
            Core facts are permanent. Pin one now: it is exempt from every trim
            and always appears first in assembled context.
          </p>
          <ShellTabs
            win={`$r = Invoke-WebRequest -UseBasicParsing -Method Put "$BASE/sessions/$SID/core-memory" -ContentType "application/json" -Body '{"fact":"The customer is on the Enterprise plan."}'\n$r.StatusCode`}
            unix={`curl -s -o /dev/null -w "%{http_code}\\n" -X PUT "$BASE/sessions/$SID/core-memory" -H "Content-Type: application/json" -d '{"fact":"The customer is on the Enterprise plan."}'`}
          />
          <Success>
            <code>204</code> means the fact was accepted and stored. There is no
            response body.
          </Success>
          <Why>
            Agents must never lose hard constraints to a similarity cutoff. Core
            facts are counted first against the token budget, so a plan name,
            policy, or identity survives even after a long conversation pushes
            everything else out.
          </Why>
        </Step>

        <Step id="step-8" num="08" title="Teach it about Alice">
          <p>
            Add eight short messages: four facts and four acknowledgements. The
            small pause after each message gives the background embedding and
            extraction workers time to finish before the next write.
          </p>
          <ShellTabs
            win={`$messages = @(\n  @{ role = "user"; content = "Alice works at Northwind Labs." },\n  @{ role = "assistant"; content = "Understood. Noted for later." },\n  @{ role = "user"; content = "Alice lives in Berlin." },\n  @{ role = "assistant"; content = "Got it. Kept in memory." },\n  @{ role = "user"; content = "Alice likes PostgreSQL." },\n  @{ role = "assistant"; content = "Okay. Noted for later." },\n  @{ role = "user"; content = "Alice knows Bob." },\n  @{ role = "assistant"; content = "Understood. Kept in memory." }\n)\n$codes = foreach ($m in $messages) {\n  $payload = $m | ConvertTo-Json -Compress\n  $code = (Invoke-WebRequest -UseBasicParsing -Method Post "$BASE/sessions/$SID/messages" -ContentType "application/json" -Body $payload).StatusCode\n  Start-Sleep -Milliseconds 300\n  $code\n}\n$codes -join " "`}
            unix={`send() {\n  curl -s -o /dev/null -w "%{http_code} " -X POST "$BASE/sessions/$SID/messages" -H "Content-Type: application/json" -d "$1"\n  sleep 0.3\n}\nsend '{"role":"user","content":"Alice works at Northwind Labs."}'\nsend '{"role":"assistant","content":"Understood. Noted for later."}'\nsend '{"role":"user","content":"Alice lives in Berlin."}'\nsend '{"role":"assistant","content":"Got it. Kept in memory."}'\nsend '{"role":"user","content":"Alice likes PostgreSQL."}'\nsend '{"role":"assistant","content":"Okay. Noted for later."}'\nsend '{"role":"user","content":"Alice knows Bob."}'\nsend '{"role":"assistant","content":"Understood. Kept in memory."}'\necho`}
          />
          <Success>
            You should see eight <code>204</code> codes separated by spaces.
            Each 204 means the message was accepted before any embedding work
            started.
          </Success>
          <Why>
            Messages return immediately; vectors and graph edges fill in behind
            the scenes. The acknowledgements keep the transcript realistic while
            avoiding extra facts that the mock graph extractor might pick up.
            When the token budget trims the head of the window, a leading
            user/assistant pair is dropped together, so a reply is not orphaned
            from the prompt that produced it.
          </Why>
        </Step>

        <Step id="step-9" num="09" title="Ask a question">
          <p>
            Add one more user message. This question becomes the automatic
            retrieval query for the next context call. Substrate always uses the
            most recent user message, so you never have to construct a separate
            search query.
          </p>
          <ShellTabs
            win={`$question = @{ role = "user"; content = "Which database does Alice like?" } | ConvertTo-Json -Compress\n(Invoke-WebRequest -UseBasicParsing -Method Post "$BASE/sessions/$SID/messages" -ContentType "application/json" -Body $question).StatusCode\nStart-Sleep -Seconds 1`}
            unix={`curl -s -o /dev/null -w "%{http_code}\\n" -X POST "$BASE/sessions/$SID/messages" -H "Content-Type: application/json" -d '{"role":"user","content":"Which database does Alice like?"}'\nsleep 1`}
          />
          <Success>
            <code>204</code> confirms the question is stored. The one-second
            pause lets its vector become searchable.
          </Success>
        </Step>

        <Step id="step-10" num="10" title="Inspect recall">
          <p>
            Search is the raw retrieval view: no context assembly, no token
            budget. Search with the exact text of the memory you want to teach
            so the target is unambiguous, then save that memory id for the
            feedback step.
          </p>
          <ShellTabs
            win={`$body = @{ query = "Alice likes PostgreSQL."; top_k = 5 } | ConvertTo-Json\n$HITS = Invoke-RestMethod -Method Post "$BASE/sessions/$SID/search" -ContentType "application/json" -Body $body\n$HITS.results | Select-Object score, text, memory_id | Format-Table -AutoSize\n$MID = $HITS.results[0].memory_id\n"top memory id: $MID"`}
            unix={`HITS=$(curl -s -X POST "$BASE/sessions/$SID/search" -H "Content-Type: application/json" -d '{"query":"Alice likes PostgreSQL.","top_k":5}')\necho "$HITS" | bun -e 'const j = JSON.parse(await Bun.stdin.text()); for (const r of j.results) console.log(r.score.toFixed(3), "-", r.text, "-", r.memory_id)'\nMID=$(echo "$HITS" | bun -e 'const j = JSON.parse(await Bun.stdin.text()); process.stdout.write(j.results[0].memory_id)')\necho "top memory id: $MID"`}
          />
          <Success>
            You should see five ranked rows, best first, each with a score,
            text, and <code>memory_id</code>. The exact text{" "}
            <code>Alice likes PostgreSQL.</code> ranks first at a score of
            1.000, so the saved <code>$MID</code> is definitely the PostgreSQL
            memory. That is the memory you will teach in step 12.
          </Success>
          <Why>
            Mock embeddings are lexical, not semantic: they reward shared words
            and character positions. Using the memory text as the query makes
            the target deterministic. With OpenAI embeddings, a natural
            question can match a paraphrase with no shared words.
          </Why>
        </Step>

        <Step id="step-11" num="11" title="Assemble context">
          <p>
            Now build the actual prompt. The <code>similarity_threshold=0</code>{" "}
            setting is deliberate: it includes every candidate so you can see
            the full ordering. The default threshold is 0.7, which is stricter
            than mock embeddings usually score.
          </p>
          <ShellTabs
            win={`$CTX = Invoke-RestMethod "$BASE/sessions/$SID/context?max_tokens=8000&similarity_threshold=0&long_term_top_k=10"\n$CTX.context\n$QID = $CTX.query_id\n"query_id: $QID"`}
            unix={`CTX=$(curl -s "$BASE/sessions/$SID/context?max_tokens=8000&similarity_threshold=0&long_term_top_k=10")\necho "$CTX" | bun -e 'const j = JSON.parse(await Bun.stdin.text()); console.log(j.context)'\nQID=$(echo "$CTX" | bun -e 'const j = JSON.parse(await Bun.stdin.text()); process.stdout.write(j.query_id)')\necho "query_id: $QID"`}
          />
          <Success>
            The output starts with <code>Fact: The customer is on the Enterprise
            plan.</code> Next come nine <code>Memory:</code> lines. The first is
            the question itself, which self-matches at 1.000; the PostgreSQL
            memory sits 5th. After the Memory lines, the same recent{" "}
            <code>user:</code> and <code>assistant:</code> turns appear again as
            the conversation window. A fresh <code>query_id</code> is saved as{" "}
            <code>$QID</code>.
          </Success>
          <Why>
            Order is the contract: core facts first, then long-term recall, then
            the recent window. The budget is shared, so nothing can overflow the
            model&apos;s context window. The query record behind{" "}
            <code>query_id</code> remembers exactly which memories were shown and
            expires after 300 seconds. The most recent user message doubles as
            the search query, which is why it appears first among the Memory
            lines.
          </Why>
          <Warn>
            If you pause for more than five minutes before step 12, the query
            record will expire. Rerun this step to mint a fresh{" "}
            <code>query_id</code>, then continue.
          </Warn>
        </Step>

        <Step id="step-12" num="12" title="Give feedback">
          <p>
            Tell Substrate that the PostgreSQL memory was helpful. This is
            explicit memory feedback. Send the same update six times: each call
            nudges the learned score by a small amount, and the cumulative
            effect is what becomes visible in the next step.
          </p>
          <ShellTabs
            win={`$feedback = @{\n  query_id = $QID\n  outcome = "positive"\n  memory_feedback = @(@{ memory_id = $MID; signal = "positive" })\n} | ConvertTo-Json -Depth 5\n1..6 | ForEach-Object {\n  (Invoke-WebRequest -UseBasicParsing -Method Post "$BASE/sessions/$SID/feedback" -ContentType "application/json" -Body $feedback).Content\n}`}
            unix={`BODY=$(printf '{"query_id":"%s","outcome":"positive","memory_feedback":[{"memory_id":"%s","signal":"positive"}]}' "$QID" "$MID")\nfor i in 1 2 3 4 5 6; do\n  curl -s -X POST "$BASE/sessions/$SID/feedback" -H "Content-Type: application/json" -d "$BODY"\n  echo\ndone`}
          />
          <Success>
            You should see six lines of <code>{'{"applied":1}'}</code>. Each
            call updates one learned score from 0 toward +1 using an exponential
            moving average with alpha 0.1. After six rounds the score is about
            0.47. A single update is too small to change the ordering; six are
            enough to move the PostgreSQL memory from 5th to 3rd among the{" "}
            <code>Memory:</code> lines.
          </Success>
          <Why>
            Retrying the same call is safe and cumulative. The score is
            per-session and per-memory, so feedback in one conversation cannot
            change another conversation&apos;s ranking. The loop is deliberately
            small: you are watching a real learned score move, not just a
            counter increment.
          </Why>
          <details className="trouble">
            <summary>I see applied: 0</summary>
            <div className="trouble-body">
              <p>
                The <code>query_id</code> is missing or older than five minutes.
                Rerun step 11, capture the new <code>$QID</code>, and post the
                feedback again within the window. The response will then be{" "}
                <code>{'{"applied":1}'}</code>.
              </p>
            </div>
          </details>
        </Step>

        <Step id="step-13" num="13" title="Confirm the learning">
          <p>
            Assemble context again with the same question. The learned score now
            participates in reranking: normalized similarity and the normalized
            learned score are blended before the final order is chosen.
          </p>
          <ShellTabs
            win={`$CTX2 = Invoke-RestMethod "$BASE/sessions/$SID/context?max_tokens=8000&similarity_threshold=0&long_term_top_k=10"\n$CTX2.context`}
            unix={`CTX2=$(curl -s "$BASE/sessions/$SID/context?max_tokens=8000&similarity_threshold=0&long_term_top_k=10")\necho "$CTX2" | bun -e 'const j = JSON.parse(await Bun.stdin.text()); console.log(j.context)'`}
          />
          <Success>
            The PostgreSQL memory should now appear 3rd among the{" "}
            <code>Memory:</code> lines, up from 5th. The question is still
            first because it is the query itself. Exact scores are
            deterministic with mock embeddings, but movement — not a fixed
            decimal — is the signal. Step 19 shows the applied counters that
            prove the updates reached the store.
          </Success>
          <Why>
            Feedback is not a dashboard-only metric. It feeds the same reranker
            used during context assembly, so a memory that helped before gets a
            better chance to be included next time.
          </Why>
        </Step>

        <Step id="step-14" num="14" title="Build a knowledge graph">
          <p>
            While messages were being embedded, a second worker extracted named
            entities and typed relationships. Read the session graph.
          </p>
          <ShellTabs
            win={`$GRAPH = Invoke-RestMethod "$BASE/sessions/$SID/knowledge"\n"ENTITIES"\n$GRAPH.entities | Select-Object name, entity_type | Format-Table -AutoSize\n"EDGES"\n$GRAPH.edges | ForEach-Object { "{0} -[{1}]-> {2}" -f $_.from, $_.relationship_type, $_.to }`}
            unix={`curl -s "$BASE/sessions/$SID/knowledge" | bun -e 'const j = JSON.parse(await Bun.stdin.text()); console.log("ENTITIES"); for (const e of j.entities) console.log(" -", e.name, "(" + e.entity_type + ")"); console.log("EDGES"); for (const e of j.edges) console.log(" -", e.from, "-[" + e.relationship_type + "]->", e.to)'`}
          />
          <Success>
            You should see Alice, Northwind Labs, Berlin, PostgreSQL, and Bob as
            entities, plus edges <code>works_at</code>, <code>lives_in</code>,{" "}
            <code>likes</code>, and <code>knows</code>. The graph is per-session
            and deduplicated.
          </Success>
          <p className="step-sub">Walk one hop, then a path</p>
          <ShellTabs
            win={`(Invoke-RestMethod "$BASE/sessions/$SID/knowledge/entities/Alice").related | Format-Table -AutoSize\nInvoke-RestMethod "$BASE/sessions/$SID/knowledge/path?from=Alice&to=Berlin"`}
            unix={`curl -s "$BASE/sessions/$SID/knowledge/entities/Alice" | bun -e 'const j = JSON.parse(await Bun.stdin.text()); for (const r of j.related) console.log(r.direction, r.relationship_type, r.name)'\ncurl -s "$BASE/sessions/$SID/knowledge/path?from=Alice&to=Berlin"`}
          />
          <Success>
            The neighbor call lists Alice&apos;s outgoing and incoming
            relationships. The path call returns{" "}
            <code>{'{"from":"Alice","to":"Berlin","path":[{"from":"Alice","relationship_type":"lives_in","to":"Berlin"}]}'}</code>
            .
          </Success>
          <Why>
            Vectors answer “what sounds similar?” Graphs answer “how is this
            connected?” A path can join people, organizations, places, and
            things that no single message mentions together.
          </Why>
          <details className="trouble">
            <summary>The graph is empty</summary>
            <div className="trouble-body">
              <p>
                Extraction is asynchronous. Wait two seconds and run the first
                command again. The mock extractor recognizes the exact phrases{" "}
                <code>works at</code>, <code>knows</code>, <code>likes</code>,
                and <code>lives in</code> with lowercase separators. A message
                such as “Alice is employed by Northwind Labs” will not match the
                mock patterns.
              </p>
            </div>
          </details>
        </Step>

        <Step id="step-15" num="15" title="Share global memory">
          <p>
            By default the session is private. Mark it Shared. Existing graph
            data merges into a process-wide global graph, and every future
            extraction from this session merges automatically.
          </p>
          <ShellTabs
            win={`(Invoke-WebRequest -UseBasicParsing -Method Put "$BASE/sessions/$SID/visibility" -ContentType "application/json" -Body '{"visibility":"Shared"}').StatusCode\n$GLOBAL = Invoke-RestMethod "$BASE/knowledge/global"\n$GLOBAL.entities | Select-Object name, entity_type | Format-Table -AutoSize\n$GLOBAL.edges | ForEach-Object { "{0} -[{1}]-> {2}" -f $_.from, $_.relationship_type, $_.to }`}
            unix={`curl -s -o /dev/null -w "%{http_code}\\n" -X PUT "$BASE/sessions/$SID/visibility" -H "Content-Type: application/json" -d '{"visibility":"Shared"}'\ncurl -s "$BASE/knowledge/global" | bun -e 'const j = JSON.parse(await Bun.stdin.text()); console.log("ENTITIES"); for (const e of j.entities) console.log(" -", e.name, "(" + e.entity_type + ")"); console.log("EDGES"); for (const e of j.edges) console.log(" -", e.from, "-[" + e.relationship_type + "]->", e.to)'`}
          />
          <Success>
            The visibility write returns <code>204</code>. The global graph
            contains the same Alice entities and edges, now readable by any
            agent.
          </Success>
          <Why>
            Sharing is an explicit consent boundary, not a default. The global
            graph keeps provenance: each entity remembers which session
            contributed it.
          </Why>
        </Step>

        <Step id="step-16" num="16" title="Add a second agent">
          <p>
            Create a second, independent session for a different agent and give
            it one overlapping fact: Carol works at the same company. Then share
            it too.
          </p>
          <ShellTabs
            win={`$SESSION2 = Invoke-RestMethod -Method Post "$BASE/sessions" -ContentType "application/json" -Body '{"agent_id":"researcher-agent"}'\n$SID2 = $SESSION2.session_id\n$SID2\n$message = @{ role = "user"; content = "Carol works at Northwind Labs." } | ConvertTo-Json -Compress\n(Invoke-WebRequest -UseBasicParsing -Method Post "$BASE/sessions/$SID2/messages" -ContentType "application/json" -Body $message).StatusCode\nStart-Sleep -Seconds 1\n(Invoke-WebRequest -UseBasicParsing -Method Put "$BASE/sessions/$SID2/visibility" -ContentType "application/json" -Body '{"visibility":"Shared"}').StatusCode`}
            unix={`SID2=$(curl -s -X POST "$BASE/sessions" -H "Content-Type: application/json" -d '{"agent_id":"researcher-agent"}' | bun -e 'const j = JSON.parse(await Bun.stdin.text()); process.stdout.write(j.session_id)')\necho "$SID2"\ncurl -s -o /dev/null -w "%{http_code} " -X POST "$BASE/sessions/$SID2/messages" -H "Content-Type: application/json" -d '{"role":"user","content":"Carol works at Northwind Labs."}'\nsleep 1\ncurl -s -o /dev/null -w "%{http_code}\\n" -X PUT "$BASE/sessions/$SID2/visibility" -H "Content-Type: application/json" -d '{"visibility":"Shared"}'`}
          />
          <Success>
            The second session id prints, then two <code>204</code> lines: one
            for the message and one for the visibility change.
          </Success>
        </Step>

        <Step id="step-17" num="17" title="Inspect shared knowledge">
          <p>
            Ask who contributed a shared entity, then traverse the merged graph.
            URL spaces are written as <code>%20</code>.
          </p>
          <ShellTabs
            win={`$SOURCES = Invoke-RestMethod "$BASE/knowledge/global/entities/Northwind%20Labs/sources"\n$SOURCES.sources\n$GPATH = Invoke-RestMethod "$BASE/knowledge/global/path?from=Carol&to=Northwind%20Labs"\n$GPATH.path`}
            unix={`curl -s "$BASE/knowledge/global/entities/Northwind%20Labs/sources"\ncurl -s "$BASE/knowledge/global/path?from=Carol&to=Northwind%20Labs"`}
          />
          <Success>
            The sources array contains both session ids. The global path from
            Carol to Northwind Labs returns one <code>works_at</code> edge. The
            entity is shared; the claim is still attributable.
          </Success>
          <Why>
            Merge, deduplicate, keep provenance. Multiple agents can strengthen
            the same knowledge without erasing where it came from.
          </Why>
        </Step>

        <Step id="step-18" num="18" title="Close the outcome loop">
          <p>
            This is the signature Substrate loop: context informs a decision,
            the action is recorded, and the real outcome reweights the memories
            that were shown. First refresh the context so the query record is
            definitely inside its five-minute lifetime.
          </p>
          <ShellTabs
            win={`$CTX3 = Invoke-RestMethod "$BASE/sessions/$SID/context?max_tokens=8000&similarity_threshold=0&long_term_top_k=10"\n$QID3 = $CTX3.query_id\n"fresh query_id: $QID3"`}
            unix={`CTX3=$(curl -s "$BASE/sessions/$SID/context?max_tokens=8000&similarity_threshold=0&long_term_top_k=10")\nQID3=$(echo "$CTX3" | bun -e 'const j = JSON.parse(await Bun.stdin.text()); process.stdout.write(j.query_id)')\necho "fresh query_id: $QID3"`}
          />
          <p className="step-sub">Record the decision</p>
          <ShellTabs
            win={`$decision = @{\n  query_id = $QID3\n  choice = "offer enterprise renewal"\n  confidence = 0.82\n  agent_id = "demo-agent"\n} | ConvertTo-Json\n$DECISION = Invoke-RestMethod -Method Post "$BASE/sessions/$SID/decisions" -ContentType "application/json" -Body $decision\n$DID = $DECISION.decision_id\n$DID`}
            unix={`BODY=$(printf '{"query_id":"%s","choice":"offer enterprise renewal","confidence":0.82,"agent_id":"demo-agent"}' "$QID3")\nDECISION=$(curl -s -X POST "$BASE/sessions/$SID/decisions" -H "Content-Type: application/json" -d "$BODY")\necho "$DECISION"\nDID=$(echo "$DECISION" | bun -e 'const j = JSON.parse(await Bun.stdin.text()); process.stdout.write(j.decision_id)')\necho "$DID"`}
          />
          <Success>
            The response is <code>201</code> with a <code>decision_id</code>.
            Substrate captured the ids of the memories that were in the context
            record, so the eventual outcome knows exactly what to credit.
          </Success>
          <p className="step-sub">Record the action that followed</p>
          <ShellTabs
            win={`$action = @{ kind = "sent_email"; detail = "Sent the renewal quote to Alice." } | ConvertTo-Json\n(Invoke-WebRequest -UseBasicParsing -Method Post "$BASE/sessions/$SID/decisions/$DID/actions" -ContentType "application/json" -Body $action).Content`}
            unix={`curl -s -X POST "$BASE/sessions/$SID/decisions/$DID/actions" -H "Content-Type: application/json" -d '{"kind":"sent_email","detail":"Sent the renewal quote to Alice."}'`}
          />
          <Success>
            <code>{'{"ok":true}'}</code> — the decision is now marked as acted,
            not just contemplated.
          </Success>
          <p className="step-sub">Record the real outcome</p>
          <ShellTabs
            win={`$outcome = @{\n  success = $true\n  profit = 1200\n  note = "Alice confirmed the renewal."\n} | ConvertTo-Json\n(Invoke-WebRequest -UseBasicParsing -Method Post "$BASE/sessions/$SID/decisions/$DID/outcome" -ContentType "application/json" -Body $outcome).Content`}
            unix={`curl -s -X POST "$BASE/sessions/$SID/decisions/$DID/outcome" -H "Content-Type: application/json" -d '{"success":true,"profit":1200,"note":"Alice confirmed the renewal."}'`}
          />
          <Success>
            <code>{'{"ok":true,"reweighted":N}'}</code>, where N is the number of
            memories captured by the decision. Here N is 9, because all nine
            Memory lines were packed into the query record. Every one receives a
            +1 reward through the same EMA used by feedback. Then read
            reliability and aggregate win rates.
          </Success>
          <ShellTabs
            win={`Invoke-RestMethod "$BASE/sessions/$SID/reliability"\nInvoke-RestMethod "$BASE/knowledge/outcome-stats"`}
            unix={`curl -s "$BASE/sessions/$SID/reliability"\ncurl -s "$BASE/knowledge/outcome-stats"`}
          />
          <Success>
            Reliability lists per-memory wins, totals, and a 0–1 rate. Outcome
            stats aggregates the choice <code>offer enterprise renewal</code>{" "}
            and the <code>demo-agent</code> by success. One positive outcome
            yields a rate of 1.
          </Success>
          <Why>
            This is ground truth, not another model&apos;s opinion. A successful
            decision moves the memories that informed it toward future inclusion;
            a failure moves them away. The next agent inherits the lesson
            automatically.
          </Why>
          <details className="trouble">
            <summary>reweighted is 0</summary>
            <div className="trouble-body">
              <p>
                The query record expired, or the decision did not capture any
                memory ids. Rerun the context call immediately above, create a
                new decision with the fresh <code>query_id</code>, then record
                the outcome within five minutes. Also make sure the context
                contains at least one <code>Memory:</code> line.
              </p>
            </div>
          </details>
        </Step>

        <Step id="step-19" num="19" title="Read the metrics">
          <p>
            Substrate exposes Prometheus text on <code>/metrics</code>. Filter
            for the counters this walkthrough moved: message writes, context
            assemblies, reranks, feedback, knowledge extraction, global memory,
            and the outcome loop.
          </p>
          <ShellTabs
            win={`(Invoke-WebRequest -UseBasicParsing http://localhost:3000/metrics).Content -split "\\n" | Select-String "substrate_memory_messages_added_total|substrate_memory_context_requests_total|substrate_feedback_total|substrate_apply_feedback_total|substrate_ovl_decisions_total|substrate_ovl_outcomes_total|substrate_ovl_reweights_total|substrate_knowledge_entities_extracted_total|substrate_retrieval_reranks_total|substrate_global_entities"`}
            unix={`curl -s http://localhost:3000/metrics | grep -E "substrate_(memory_(messages_added_total|context_requests_total)|feedback_total|apply_feedback_total|ovl_decisions_total|ovl_outcomes_total|ovl_reweights_total|knowledge_entities_extracted_total|retrieval_reranks_total|global_entities)"`}
          />
          <Success>
            On a fresh API process, after the full walkthrough you should see
            numeric lines such as{" "}
            <code>substrate_memory_messages_added_total{"{"}role=&quot;user&quot;{"}"} 5</code>
            , <code>substrate_memory_context_requests_total{"{}"} 3</code>,{" "}
            <code>
              substrate_feedback_total{"{"}mode=&quot;explicit&quot;,signal=&quot;positive&quot;{"}"}{" "}
              6
            </code>
            , <code>substrate_apply_feedback_total{"{}"} 6</code>,{" "}
            <code>substrate_ovl_decisions_total{"{}"} 1</code>, and{" "}
            <code>substrate_ovl_reweights_total{"{}"} 9</code>. Counters without
            labels print an empty label set. Help and type comments print even
            for counters that have not fired yet. If the API has handled other
            traffic, or you restarted it part way through, the absolute counts
            will differ; the counter names and labels are the reliable part.
          </Success>
          <Why>
            The pipeline is observable at every stage. You can see queue depth,
            embedding duration, vector-search latency, rerank time, feedback
            applications, snapshot state, and per-role message counts in the
            same scrape. No proprietary agent is required.
          </Why>
        </Step>

        <Step id="step-20" num="20" title="Clean up and stop">
          <p>
            Delete the sessions you created. Deletion is idempotent and always
            returns <code>204</code>. In single mode this call removes the
            session record, its messages, core facts, and vectors. The
            process-wide stores — knowledge graph, global provenance, summaries,
            learned scores, and OVL records — are not pruned here; they remain
            until you stop the API. Cluster mode routes the same delete through
            the state machine, which does prune every store.
          </p>
          <ShellTabs
            win={`(Invoke-WebRequest -UseBasicParsing -Method Delete "$BASE/sessions/$SID").StatusCode\n# Only if you completed step 16:\n(Invoke-WebRequest -UseBasicParsing -Method Delete "$BASE/sessions/$SID2").StatusCode`}
            unix={`curl -s -o /dev/null -w "%{http_code}\\n" -X DELETE "$BASE/sessions/$SID"\n# Only if you completed step 16:\ncurl -s -o /dev/null -w "%{http_code}\\n" -X DELETE "$BASE/sessions/$SID2"`}
          />
          <Success>
            Each command prints <code>204</code>, even if you run it twice.
            Because this walkthrough uses single mode, the graph and learned
            state survive the delete until the process stops. That difference is
            exactly why cluster deletion is replicated rather than handled as a
            local side effect.
          </Success>
          <p>
            In <strong>Terminal 1</strong>, press{" "}
            <kbd>Ctrl</kbd>+<kbd>C</kbd> to stop the API. Because single-mode
            stores are in memory, stopping the process clears all data. That is
            the fastest reset.
          </p>
          <Success>
            You have now exercised every layer of the memory loop: sessions,
            facts, messages, embeddings, vector search, context assembly,
            adaptive reranking, the knowledge graph, shared global memory, the
            Outcome Verification Layer, and Prometheus metrics.
          </Success>
        </Step>
      </div>

      <section className="labs" id="labs">
        <p className="page-eyebrow">Optional labs</p>
        <h2 className="page-title">Go deeper, one layer at a time.</h2>
        <p className="page-intro">
          Each lab is independent and starts from a stopped server. Pick the one
          that matches what you want to understand. Labs A and C restart the API
          with settings that only apply at process start; Lab B needs three
          nodes; Lab D runs the reproducible precision benchmark.
        </p>
        <nav className="toc" aria-label="Optional labs">
          <div className="toc-head">
            <span className="toc-title">Labs</span>
            <span className="toc-count">4 optional tracks</span>
          </div>
          <div className="toc-grid">
            {labs.map((lab) => (
              <a href={`#${lab.id}`} key={lab.id}>
                <span className="n">{lab.n}</span>
                <span>{lab.title}</span>
              </a>
            ))}
          </div>
        </nav>

        <div className="lab-list">
          <Lab
            id="lab-compaction"
            num="A"
            title="Compaction & summaries"
            time="10 minutes"
          >
            <p>
              Long conversations outgrow any recent window. This lab restarts
              the API with a low threshold so compaction happens after six
              messages instead of fifty.
            </p>
            <p className="step-sub">Restart the API with compaction settings</p>
            <ShellTabs
              win={`cd "E:\\workstuff\\substrate\\apps\\api"\n$env:CONSOLIDATION_THRESHOLD = "5"\n$env:CONSOLIDATION_TARGET_WINDOW = "2"\nbun src/index.ts`}
              unix={`cd ~/substrate/apps/api\nCONSOLIDATION_THRESHOLD=5 CONSOLIDATION_TARGET_WINDOW=2 bun src/index.ts`}
            />
            <Success>
              <code>server running on 3000</code> again. The environment values
              are read once at startup. Setting them only in Terminal 1 is
              enough; requests in Terminal 2 do not need them.
            </Success>
            <p className="step-sub">Create a fresh session and add six messages</p>
            <ShellTabs
              win={`$BASE = "http://localhost:3000"\n$SID = (Invoke-RestMethod -Method Post "$BASE/sessions" -ContentType "application/json" -Body '{"agent_id":"compaction-demo"}').session_id\n$messages = @(\n  @{ role = "user"; content = "Our team ships on Fridays." },\n  @{ role = "assistant"; content = "Understood. Noted for later." },\n  @{ role = "user"; content = "The release train is named Aurora." },\n  @{ role = "assistant"; content = "Got it. Kept in memory." },\n  @{ role = "user"; content = "The on-call rotation changes on Mondays." },\n  @{ role = "assistant"; content = "Understood. Kept in memory." }\n)\n$codes = foreach ($m in $messages) {\n  $payload = $m | ConvertTo-Json -Compress\n  $code = (Invoke-WebRequest -UseBasicParsing -Method Post "$BASE/sessions/$SID/messages" -ContentType "application/json" -Body $payload).StatusCode\n  Start-Sleep -Milliseconds 350\n  $code\n}\n$codes -join " "\nStart-Sleep -Seconds 2`}
              unix={`BASE="http://localhost:3000"\nSID=$(curl -s -X POST "$BASE/sessions" -H "Content-Type: application/json" -d '{"agent_id":"compaction-demo"}' | bun -e 'const j = JSON.parse(await Bun.stdin.text()); process.stdout.write(j.session_id)')\nsend() {\n  curl -s -o /dev/null -w "%{http_code} " -X POST "$BASE/sessions/$SID/messages" -H "Content-Type: application/json" -d "$1"\n  sleep 0.35\n}\nsend '{"role":"user","content":"Our team ships on Fridays."}'\nsend '{"role":"assistant","content":"Understood. Noted for later."}'\nsend '{"role":"user","content":"The release train is named Aurora."}'\nsend '{"role":"assistant","content":"Got it. Kept in memory."}'\nsend '{"role":"user","content":"The on-call rotation changes on Mondays."}'\nsend '{"role":"assistant","content":"Understood. Kept in memory."}'\necho\nsleep 2`}
            />
            <Success>
              You should see exactly six <code>204</code> codes: six messages
              cross the threshold of five and enqueue one consolidation job.
            </Success>
            <p className="step-sub">Read the stored summary</p>
            <ShellTabs
              win={`$SUMS = Invoke-RestMethod "$BASE/sessions/$SID/summaries"\n$SUMS.summaries | Format-List`}
              unix={`curl -s "$BASE/sessions/$SID/summaries" | bun -e 'const j = JSON.parse(await Bun.stdin.text()); console.log(JSON.stringify(j.summaries, null, 2))'`}
            />
            <Success>
              One summary is stored. With a target window of two, it consumed the
              first four messages: <code>consumed_count: 4</code>, the matching
              message ids, <code>model: &quot;mock&quot;</code>, and{" "}
              <code>prompt_version: &quot;summarize_v1&quot;</code>. The mock
              text begins <code>Summary of 4 messages:</code>.
            </Success>
            <p className="step-sub">See what remains in the recent window</p>
            <ShellTabs
              win={`$CTX = Invoke-RestMethod "$BASE/sessions/$SID/context?max_tokens=8000&similarity_threshold=0&long_term_top_k=10"\n$CTX.context`}
              unix={`curl -s "$BASE/sessions/$SID/context?max_tokens=8000&similarity_threshold=0&long_term_top_k=10" | bun -e 'const j = JSON.parse(await Bun.stdin.text()); console.log(j.context)'`}
            />
            <Success>
              The last two messages appear as <code>user:</code> and{" "}
              <code>assistant:</code> lines. The four older messages are gone
              from the recent window, but their vectors remain searchable, so
              they can still appear as <code>Memory:</code> lines.
            </Success>
            <Warn>
              The summary is stored for inspection; it is <strong>not</strong>{" "}
              automatically injected into assembled context. The context
              demonstrates vector recall plus the recent window. This is a real
              boundary of the current build, not a bug in your setup.
            </Warn>
          </Lab>

          <Lab
            id="lab-cluster"
            num="B"
            title="Three-node cluster & time travel"
            time="15 minutes · advanced"
          >
            <p>
              Single mode has no durable log, so history endpoints return{" "}
              <code>501</code> there. This lab starts three Raft nodes with a
              persistent SQLite log, then reconstructs a session at a named
              checkpoint.
            </p>
            <Warn>
              Stop the single API first and free ports 3000–3002 and 9001–9003.
              Use fresh database paths. The commands below write files inside{" "}
              <code>apps/api</code>.
            </Warn>
            <p className="step-sub">Create the three environment files</p>
            <p>
              In <code>apps/api</code>, create <code>node1.env</code>:
            </p>
            <CodeBlock
              code={`NODE_ID=1
PORT=3000
RAFT_ADDR=127.0.0.1:9001
RAFT_DB_PATH=./data/n1.redb
CLUSTER_PEERS=2:127.0.0.1:9002,3:127.0.0.1:9003
CLUSTER_HTTP_PEERS=1:http://127.0.0.1:3000,2:http://127.0.0.1:3001,3:http://127.0.0.1:3002`}
              label="node1.env"
            />
            <p>Create <code>node2.env</code>:</p>
            <CodeBlock
              code={`NODE_ID=2
PORT=3001
RAFT_ADDR=127.0.0.1:9002
RAFT_DB_PATH=./data/n2.redb
CLUSTER_PEERS=1:127.0.0.1:9001,3:127.0.0.1:9003
CLUSTER_HTTP_PEERS=1:http://127.0.0.1:3000,2:http://127.0.0.1:3001,3:http://127.0.0.1:3002`}
              label="node2.env"
            />
            <p>Create <code>node3.env</code>:</p>
            <CodeBlock
              code={`NODE_ID=3
PORT=3002
RAFT_ADDR=127.0.0.1:9003
RAFT_DB_PATH=./data/n3.redb
CLUSTER_PEERS=1:127.0.0.1:9001,2:127.0.0.1:9002
CLUSTER_HTTP_PEERS=1:http://127.0.0.1:3000,2:http://127.0.0.1:3001,3:http://127.0.0.1:3002`}
              label="node3.env"
            />
            <p className="step-sub">Start all three nodes</p>
            <p>
              Open three terminals. In each one, run exactly one of these
              commands from <code>apps/api</code>:
            </p>
            <CodeBlock
              code={`cd "E:\\workstuff\\substrate\\apps\\api"
bun --env-file=node1.env src/index.ts`}
              label="Terminal 1 · node 1"
            />
            <CodeBlock
              code={`cd "E:\\workstuff\\substrate\\apps\\api"
bun --env-file=node2.env src/index.ts`}
              label="Terminal 2 · node 2"
            />
            <CodeBlock
              code={`cd "E:\\workstuff\\substrate\\apps\\api"
bun --env-file=node3.env src/index.ts`}
              label="Terminal 3 · node 3"
            />
            <p>
              On macOS or Linux, use <code>cd ~/substrate/apps/api</code> and the
              same <code>bun --env-file=…</code> commands.
            </p>
            <Success>
              Each terminal prints <code>raftNode started</code> and{" "}
              <code>server running on 3000</code>, <code>3001</code>, or{" "}
              <code>3002</code>. Within a second or two one node becomes leader.
            </Success>
            <p className="step-sub">Find the leader</p>
            <p>
              Open a fourth terminal for requests. These reads may go to any
              node; a write to a follower is answered with a 307 redirect to the
              leader, which your HTTP client follows automatically.
            </p>
            <ShellTabs
              win={`foreach ($p in 3000, 3001, 3002) {\n  $status = Invoke-RestMethod "http://localhost:$p/cluster"\n  "$p => role: $($status.role), leader: $($status.leader_id), term: $($status.term)"\n}`}
              unix={`for p in 3000 3001 3002; do\n  echo -n "$p => "\n  curl -s "http://localhost:$p/cluster"\n  echo\ndone`}
            />
            <Success>
              One node reports <code>leader</code>; the others report{" "}
              <code>follower</code> and the same leader id. All three report the
              same term and applied index.
            </Success>
            <p className="step-sub">Write through the cluster</p>
            <ShellTabs
              win={`$SESSION = Invoke-RestMethod -Method Post "http://localhost:3000/sessions" -ContentType "application/json" -Body '{"agent_id":"cluster-demo"}'\n$SID = $SESSION.session_id\n$messages = @(\n  @{ role = "user"; content = "Dana works at Acme." },\n  @{ role = "assistant"; content = "Understood. Noted for later." },\n  @{ role = "user"; content = "Dana lives in Lisbon." },\n  @{ role = "assistant"; content = "Got it. Kept in memory." }\n)\n$codes = foreach ($m in $messages) {\n  $payload = $m | ConvertTo-Json -Compress\n  $code = (Invoke-WebRequest -UseBasicParsing -Method Post "http://localhost:3000/sessions/$SID/messages" -ContentType "application/json" -Body $payload).StatusCode\n  Start-Sleep -Milliseconds 300\n  $code\n}\n$codes -join " "\nStart-Sleep -Seconds 1\n$SID`}
              unix={`SID=$(curl -s -L -X POST "http://localhost:3000/sessions" -H "Content-Type: application/json" -d '{"agent_id":"cluster-demo"}' | bun -e 'const j = JSON.parse(await Bun.stdin.text()); process.stdout.write(j.session_id)')\nsend() {\n  curl -s -L -o /dev/null -w "%{http_code} " -X POST "http://localhost:3000/sessions/$SID/messages" -H "Content-Type: application/json" -d "$1"\n  sleep 0.3\n}\nsend '{"role":"user","content":"Dana works at Acme."}'\nsend '{"role":"assistant","content":"Understood. Noted for later."}'\nsend '{"role":"user","content":"Dana lives in Lisbon."}'\nsend '{"role":"assistant","content":"Got it. Kept in memory."}'\necho\nsleep 1\necho "$SID"`}
            />
            <Success>
              All writes return <code>204</code>. If port 3000 is a follower,
              the client follows the 307 to the leader automatically. The
              session id prints after the write codes.
            </Success>
            <p className="step-sub">Read the replicated history</p>
            <ShellTabs
              win={`$HIST = Invoke-RestMethod "http://localhost:3000/sessions/$SID/history"\n$HIST.history | Format-Table -AutoSize`}
              unix={`curl -s -L "http://localhost:3000/sessions/$SID/history" | bun -e 'const j = JSON.parse(await Bun.stdin.text()); for (const h of j.history) console.log(h.index, h.kind)'`}
            />
            <Success>
              You should see a <code>RegisterSession</code> entry followed by{" "}
              <code>AddMessage</code> entries and background{" "}
              <code>AddKnowledge</code> entries from the extractor, each with a
              log index. The history is read from the local SQLite copy on
              whichever node served the request.
            </Success>
            <p className="step-sub">Create a checkpoint, then change state</p>
            <ShellTabs
              win={`$CP = Invoke-RestMethod -Method Post "http://localhost:3000/sessions/$SID/checkpoints" -ContentType "application/json" -Body '{"name":"before-tea"}'\n$CP\n$message = @{ role = "user"; content = "Dana likes tea." } | ConvertTo-Json -Compress\n(Invoke-WebRequest -UseBasicParsing -Method Post "http://localhost:3000/sessions/$SID/messages" -ContentType "application/json" -Body $message).StatusCode\nStart-Sleep -Seconds 1`}
              unix={`CP=$(curl -s -L -X POST "http://localhost:3000/sessions/$SID/checkpoints" -H "Content-Type: application/json" -d '{"name":"before-tea"}')\necho "$CP"\ncurl -s -L -o /dev/null -w "%{http_code}\\n" -X POST "http://localhost:3000/sessions/$SID/messages" -H "Content-Type: application/json" -d '{"role":"user","content":"Dana likes tea."}'\nsleep 1`}
            />
            <Success>
              The checkpoint returns <code>201</code> with{" "}
              <code>name: &quot;before-tea&quot;</code> and its{" "}
              <code>at_index</code>. The new message returns <code>204</code>.
            </Success>
            <p className="step-sub">Travel back to the checkpoint</p>
            <ShellTabs
              win={`$AT = Invoke-RestMethod "http://localhost:3000/sessions/$SID/at?checkpoint=before-tea"\n$AT.messages | Format-Table role, content -AutoSize\n$LAST = (Invoke-RestMethod "http://localhost:3000/sessions/$SID/history").history[-1].index\n$DIFF = Invoke-RestMethod "http://localhost:3000/sessions/$SID/diff?from=$($CP.at_index)&to=$LAST"\n$DIFF`}
              unix={`AT=$(curl -s -L "http://localhost:3000/sessions/$SID/at?checkpoint=before-tea")\necho "$AT" | bun -e 'const j = JSON.parse(await Bun.stdin.text()); for (const m of j.messages) console.log(m.role + ": " + m.content)'\nLAST=$(curl -s -L "http://localhost:3000/sessions/$SID/history" | bun -e 'const j = JSON.parse(await Bun.stdin.text()); process.stdout.write(String(j.history.at(-1).index))')\ncurl -s -L "http://localhost:3000/sessions/$SID/diff?from=$(echo "$CP" | bun -e 'const j = JSON.parse(await Bun.stdin.text()); process.stdout.write(String(j.at_index))')&to=$LAST"`}
            />
            <Success>
              The reconstructed state stops before tea: only Dana, Acme, and
              Lisbon messages appear. The diff from the checkpoint to the latest
              index reports a message-count delta of 1 and the tea-related
              changes.
            </Success>
            <Why>
              Reconstruction saves live stores, suspends side effects, replays
              the snapshot plus log into a clean state, captures the session, and
              restores live memory. Time travel cannot mutate current sessions or
              duplicate embeddings.
            </Why>
            <Warn>
              Requests older than the retention floor return <code>410</code>{" "}
              with <code>outside retention window</code>. Checkpoints are named
              pointers into the retained log. Stop all three nodes with{" "}
              <kbd>Ctrl</kbd>+<kbd>C</kbd>; the SQLite files remain under{" "}
              <code>apps/api/data</code>. Delete that folder after stopping for a
              fresh cluster.
            </Warn>
          </Lab>

          <Lab
            id="lab-openai"
            num="C"
            title="Real semantic embeddings"
            time="5 minutes"
          >
            <p>
              Mock embeddings are deterministic and lexical. To match meaning
              instead of characters, switch the embedding provider, knowledge
              extractor, and summarizer to OpenAI. This is optional and incurs a
              small provider charge.
            </p>
            <Warn>
              You need an OpenAI API key. Never commit it to the repository. The
              main walkthrough does not need this key.
            </Warn>
            <p className="step-sub">Restart with OpenAI providers</p>
            <ShellTabs
              win={`cd "E:\\workstuff\\substrate\\apps\\api"\n$env:EMBEDDING_PROVIDER = "openai"\n$env:KNOWLEDGE_EXTRACTOR = "openai"\n$env:SUMMARIZER = "openai"\n$env:OPENAI_API_KEY = "sk-your-key-here"\nbun src/index.ts`}
              unix={`cd ~/substrate/apps/api\nEMBEDDING_PROVIDER=openai KNOWLEDGE_EXTRACTOR=openai SUMMARIZER=openai OPENAI_API_KEY=sk-your-key-here bun src/index.ts`}
            />
            <Success>
              The API starts with <code>server running on 3000</code>. Embeddings
              now call <code>text-embedding-3-small</code>. Knowledge extraction
              calls <code>gpt-4o-mini</code> with temperature 0; summarization
              uses <code>gpt-4o-mini</code> with the provider&apos;s default
              temperature. The optional <code>OPENAI_BASE_URL</code> can point
              at a compatible gateway.
            </Success>
            <p className="step-sub">Try a paraphrase with no shared keywords</p>
            <p>
              In Terminal 2, create a session, add the message{" "}
              <em>“The deployment failed right after the database migration
              ran.”</em>, wait a moment, then search for{" "}
              <em>“Why did the rollout break?”</em>. Semantic embeddings should
              retrieve the deployment memory even though the two sentences share
              almost no words. With mock embeddings, that recall is unreliable by
              design.
            </p>
            <Warn>
              If the provider returns 429, the client retries up to three times
              with capped exponential backoff. If the key is invalid, embedding
              jobs are marked failed and no vector is inserted; the API itself
              stays up.
            </Warn>
          </Lab>

          <Lab
            id="lab-benchmark"
            num="D"
            title="Run the precision benchmark"
            time="3–5 minutes"
          >
            <p>
              The repository ships a seeded, placebo-controlled benchmark. It
              compares verified outcome feedback, blind feedback on distractors,
              and no feedback at all across 60 trials and 120 query
              observations. It uses whatever server you point it at; with the
              default mock embeddings it is free and deterministic.
            </p>
            <p className="step-sub">Start the default API, then run the benchmark</p>
            <p>
              In Terminal 1, restart with no environment overrides (step 4).
              Then, from the repository root in Terminal 2:
            </p>
            <ShellTabs
              win={`cd "E:\\workstuff\\substrate"\nbun bench/precision-eval.ts http://127.0.0.1:3000`}
              unix={`cd ~/substrate\nbun bench/precision-eval.ts http://127.0.0.1:3000`}
            />
            <Success>
              Each arm prints precision before and after, a paired delta, and a
              95% confidence interval. The final causal contrast subtracts the
              blind arm from the verified arm, correcting for placebo effects.
              The full dataset is written to{" "}
              <code>bench/out/run.json</code>.
            </Success>
            <Why>
              The benchmark is designed to separate the outcome signal from
              drift, repeated queries, and simply rerunning the system. It
              creates and deletes 60 temporary sessions, so your own demo data
              is untouched.
            </Why>
            <Warn>
              <b>Read the result as a measurement, not a promised lift.</b> On
              the default mock embeddings, a run can legitimately report 0.00%
              precision before and after in all three arms. The mock embedder is
              lexical, so the seeded distractors can fill the 15-line pack
              without any of the seeded “good” memories; the learned bonus then
              has nothing to promote. The script still prints its summary and
              writes the raw observations, which is the useful part. A positive
              causal contrast requires the learned signal to outweigh the
              lexical similarity gap in your chosen configuration.
            </Warn>
            <Warn>
              The benchmark server must be single-mode or a healthy cluster; it
              waits up to 30 seconds for <code>/health</code>. The default base
              URL in the script is <code>http://127.0.0.1:3030</code>, so passing{" "}
              <code>http://127.0.0.1:3000</code> explicitly is required for this
              walkthrough.
            </Warn>
          </Lab>
        </div>
      </section>

      <div className="page-ctas">
        <Link className="btn btn-primary" href="/core">
          Explore the full capability map
        </Link>
        <Link className="text-link" href="/">
          Back to home
        </Link>
      </div>
    </main>
  );
}
