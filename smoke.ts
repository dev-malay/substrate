const base = "http://localhost:3000";
let pass = 0;
let fail = 0;
function check(name: string, ok: boolean, extra = "") {
  if (ok) {
    pass += 1;
    console.log(name + ": pass");
  } else {
    fail += 1;
    console.log(name + ": FAIL " + extra);
  }
}

const h = await fetch(base + "/health");
check("health 200 empty", h.status === 200 && (await h.text()) === "");

const s = await (await fetch(base + "/sessions", { method: "POST" })).json();
const sid = s.session_id as string;
check("session id", typeof sid === "string" && sid.length > 0);

async function addMsg(role: string, content: string) {
  return fetch(base + "/sessions/" + sid + "/messages", {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ role, content }),
  });
}
check("add 1", (await addMsg("user", "Alice works at Acme")).status === 204);
check("add 2", (await addMsg("user", "rust ownership rules")).status === 204);
check("add 3", (await addMsg("assistant", "noted both")).status === 204);
const bad = await fetch(base + "/sessions/" + sid + "/messages", {
  method: "POST",
  headers: { "content-type": "application/json" },
  body: JSON.stringify({ role: "user" }),
});
check("bad 422", bad.status === 422);

await new Promise((r) => setTimeout(r, 1500));
const search = await (
  await fetch(base + "/sessions/" + sid + "/search", {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ query: "Alice", top_k: 3 }),
  })
).json();
check("search hits", search.results.length > 0, JSON.stringify(search));
check(
  "search shape",
  search.results.every(
    (r: { memory_id: string; text: string; score: number }) =>
      r.memory_id && r.text && typeof r.score === "number",
  ),
);

await fetch(base + "/sessions/" + sid + "/core-memory", {
  method: "PUT",
  headers: { "content-type": "application/json" },
  body: JSON.stringify({ fact: "likes tea" }),
});
const ctx = await (await fetch(base + "/sessions/" + sid + "/context?long_term_top_k=3")).json();
check("context query id", !!ctx.query_id);
check("context fact first", String(ctx.context).startsWith("Fact: likes tea"));
check("context memory", String(ctx.context).includes("Memory:"));

const k = await (await fetch(base + "/sessions/" + sid + "/knowledge")).json();
check("graph entities", k.entities.length >= 2, JSON.stringify(k));
check("graph edges", k.edges.length >= 1);
const path = await (
  await fetch(base + "/sessions/" + sid + "/knowledge/path?from=Alice&to=Acme")
).json();
check("graph path", path.path && path.path.length >= 1, JSON.stringify(path));

await fetch(base + "/sessions/" + sid + "/visibility", {
  method: "PUT",
  headers: { "content-type": "application/json" },
  body: JSON.stringify({ visibility: "Shared" }),
});
await new Promise((r) => setTimeout(r, 500));
const g = await (await fetch(base + "/knowledge/global")).json();
check("global merged", g.entities.length >= 2, JSON.stringify(g));

await new Promise((r) => setTimeout(r, 2500));
const sums = await (await fetch(base + "/sessions/" + sid + "/summaries")).json();
check("auto summary", sums.summaries.length >= 1, JSON.stringify(sums));

const fb = await (
  await fetch(base + "/sessions/" + sid + "/feedback", {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ query_id: ctx.query_id, outcome: "positive" }),
  })
).json();
check("feedback applied", fb.applied >= 1, JSON.stringify(fb));
const fbUnknown = await (
  await fetch(base + "/sessions/" + sid + "/feedback", {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ query_id: "missing", outcome: "positive" }),
  })
).json();
check("feedback unknown noop", fbUnknown.applied === 0);

const hist = await fetch(base + "/sessions/" + sid + "/history");
check("history 501 single", hist.status === 501);
const cps = await (await fetch(base + "/sessions/" + sid + "/checkpoints")).json();
check("checkpoints list", Array.isArray(cps.checkpoints));

const del = await fetch(base + "/sessions/" + sid, { method: "DELETE" });
check("delete 204", del.status === 204);
const gone = await fetch(base + "/sessions/" + sid + "/context");
check("gone 404", gone.status === 404);

const cl = await fetch(base + "/cluster");
check("cluster 503 single", cl.status === 503);

console.log(`TOTAL pass=${pass} fail=${fail}`);
if (fail > 0) process.exit(1);
