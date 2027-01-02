import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { mkdtempSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { test } from "node:test";
import { fileURLToPath } from "node:url";
import { sourcePacket, reviewSources, clients, SOURCE_POLICY } from "../scripts/import-source-review.mjs";

const raw = { head: "a".repeat(40), model: "Public landmark model, MIT", sources: "Geometry from a named public domain lidar dataset" };
const clear = { verdict: "clear", refs: ["model", "sources"], reason: "The source record covers the geometry." };
const low = { unsupported: .1, missing: .1, overlooked: .1 };

test("preview scopes the packet and keeps the head out of provider input", () => {
  const parsed = sourcePacket(raw);
  assert.equal(parsed.head, raw.head);
  assert.deepEqual(parsed.packet, { policy: SOURCE_POLICY, evidence: [{ ref: "model", text: raw.model }, { ref: "sources", text: raw.sources }] });
  for (const bad of [{ ...raw, head: "abc" }, { ...raw, body: "unreviewed PR text" }, { ...raw, sources: "Contact private@example.com" }, { ...raw, model: "a".repeat(8193) }]) {
    assert.throws(() => sourcePacket(bad));
  }
});

test("preview rejects recognizable credential assignments and private key headers", () => {
  for (const sources of ["DEEPSEEK_API_KEY=example", "TYPESAFE_API_KEY=example", '{\"password\": \"example\"}', "-----BEGIN PRIVATE KEY-----", "-----BEGIN OPENSSH PRIVATE KEY-----"]) {
    assert.throws(() => sourcePacket({ ...raw, sources }));
  }
});

test("screen both the input and the draft before forwarding text", async () => {
  for (const text of ["(415) 555-0123", "ghp_example1234567", "github_pat_example12345", "sk-example1234567",
    '"token": "example"', "client_secret=example", "Bearer example12345"]) {
    assert.throws(() => sourcePacket({ ...raw, model: text }));
    assert.throws(() => sourcePacket({ ...raw, sources: text }));
    const report = await reviewSources(sourcePacket(raw), {
      draft: async () => ({ ...clear, reason: text }), check: async () => assert.fail("unexpected Jev call"),
    });
    assert.equal(report.stage, "invalid-draft");
    assert.ok(!JSON.stringify(report).includes(text));
  }
});

test("DeepSeek drafts first and Jev gets that exact draft and its source evidence", async () => {
  const { head, packet } = sourcePacket(raw);
  const run = await reviewSources({ head, packet }, {
    draft: async p => { assert.equal(p, packet); return clear; },
    check: async (p, d) => { assert.equal(p, packet); assert.equal(d, clear); return low; },
  });
  assert.equal(run.head, head);
  assert.equal(run.stage, "verified-draft");
  assert.equal(run.verdict, "clear");
  assert.equal(run.advisory, true);
});

test("invalid, blank or invented references stop before Jev", async () => {
  for (const answer of [" ", { ...clear, refs: ["unseen"] }, { ...clear, refs: [] }, { ...clear, refs: ["model"] }, { ...clear, approve: true }]) {
    const run = await reviewSources(sourcePacket(raw), { draft: async () => answer, check: async () => assert.fail("unexpected Jev call") });
    assert.equal(run.stage, "invalid-draft");
    assert.equal(run.verdict, "needs-evidence");
  }
});

test("a missing evidence flag survives uncertainty and changes a clear to a handoff", async () => {
  const r = await reviewSources(sourcePacket({ ...raw, sources: "The converter is MIT; no geometry inputs are named." }), { draft: async () => clear, check: async () => ({ ...low, missing: .92, overlooked: .5 }) });
  assert.equal(r.verdict, "needs-evidence");
  assert.deepEqual(r.flags, ["missing"]);
  assert.deepEqual(r.uncertain, ["overlooked"]);
  assert.equal(r.draft.verdict, "clear");
});

test("uncertain or unavailable verification cannot clear a packet", async () => {
  for (const check of [async () => ({ ...low, missing: .5 }), async () => { throw Error("provider did not answer"); }, async () => ({ ...low, missing: NaN })]) {
    assert.equal((await reviewSources(sourcePacket(raw), { draft: async () => clear, check })).verdict, "needs-evidence");
  }
});

test("requests are bounded and credentials do not cross providers", async () => {
  const requests = [];
  const get = async (url, req) => {
    requests.push({ url, req });
    const data = url.includes("typesafe")
      ? { model: "jev-1.16.0", answers: Object.fromEntries(Object.entries(low).map(([k,v]) => [k, { noul: v }])) }
      : { model: "deepseek-flash", choices: [{ finish_reason: "stop", message: { content: JSON.stringify(clear) } }] };
    return new Response(JSON.stringify(data));
  };
  const provider = clients({ DEEPSEEK_API_KEY: "fake-ds", TYPESAFE_API_KEY: "fake-jev" }, get);
  const report = await reviewSources(sourcePacket(raw), provider);
  assert.equal(report.verdict, "clear");
  assert.deepEqual(report.requested, { route: "direct", draft: "deepseek-flash", verifier: "jev-1.16.0" });
  assert.ok(!JSON.stringify(report).includes("fake-"));
  assert.deepEqual(requests.map(r => r.url), ["https://api.deepseek.com/chat/completions", "https://api.typesafe.ai/v1/systemone"]);
  assert.equal(JSON.parse(requests[0].req.body).model, "deepseek-flash");
  assert.deepEqual(requests.map(r => r.req.headers.authorization), ["Bearer fake-ds", "Bearer fake-jev"]);
  assert.ok(requests.every(r => r.req.redirect === "error" && r.req.signal instanceof AbortSignal));
  assert.throws(() => clients({ TYPESAFE_API_KEY: "fake-jev", SOURCE_REVIEW_PROXY_PORT: "80/../" }, get));
});

test("the loopback route has its own key and does not fall back", async () => {
  const requests = [];
  const provider = clients({ DEEPSEEK_API_KEY: "fake-ds", TYPESAFE_API_KEY: "fake-jev", SOURCE_REVIEW_PROXY_PORT: "9338", SOURCE_REVIEW_PROXY_TOKEN: "fake-proxy" }, async (url, req) => {
    requests.push([url, req.headers.authorization]);
    return new Response(null, { status: 402 });
  });
  const r = await reviewSources(sourcePacket(raw), provider);
  assert.equal(r.stage, "draft-error");
  assert.deepEqual(r.requested, { route: "nous-proxy", draft: "deepseek/deepseek-v4.1-flash-1214", verifier: "jev-1.16.0" });
  assert.deepEqual(requests, [["http://127.0.0.1:9338/v1/chat/completions", "Bearer fake-proxy"]]);
});

const cli = fileURLToPath(new URL("../scripts/import-source-review.mjs", import.meta.url));
const runCli = (...args) => spawnSync(process.execPath, [cli, ...args], { env: {}, encoding: "utf8", timeout: 5000 });

test("contributors can run the bundled example without keys and verify the same packet offline", async () => {
  const example = fileURLToPath(new URL("./fixtures/import-source-review-example.json", import.meta.url));
  const dir = mkdtempSync(join(tmpdir(), "import-source-review-"));
  const receipt = join(dir, "report.json"), modified = join(dir, "packet.json");
  const preview = runCli(example);
  assert.equal(preview.status, 0, preview.stderr);
  const first = JSON.parse(preview.stdout);
  assert.equal(first.mode, "preview");
  assert.match(first.evidenceSha256, /^[a-f0-9]{64}$/);
  assert.equal(preview.stdout.includes("lidar"), false);
  const report = await reviewSources(sourcePacket(raw), { draft: async () => clear, check: async () => low });
  assert.equal(report.evidenceSha256, first.evidenceSha256);
  writeFileSync(receipt, JSON.stringify(report));
  assert.equal(runCli(example, "--verify", receipt).status, 0);
  const requested = { route: "direct", draft: "deepseek-flash", verifier: "jev-1.16.0" };
  writeFileSync(receipt, JSON.stringify({ ...report, requested }));
  assert.equal(runCli(example, "--verify", receipt).status, 0);
  assert.match(report.rulesSha256, /^[a-f0-9]{64}$/);
  writeFileSync(receipt, JSON.stringify({ ...report, rulesSha256: "0".repeat(64) }));
  const olderRules = runCli(example, "--verify", receipt);
  assert.equal(olderRules.status, 1);
  assert.match(olderRules.stderr, /decision rules/);
  writeFileSync(receipt, JSON.stringify(report));
  writeFileSync(modified, JSON.stringify({ ...raw, sources: `${raw.sources}.` }));
  const stale = runCli(modified, "--verify", receipt);
  assert.equal(stale.status, 1);
  assert.match(stale.stderr, /does not match/);
  writeFileSync(modified, JSON.stringify({ ...raw, head: "b".repeat(40) }));
  assert.equal(runCli(modified, "--verify", receipt).status, 1);
  writeFileSync(receipt, preview.stdout);
  assert.equal(runCli(example, "--verify", receipt).status, 2);
});

test("verification rejects an inconsistent saved verdict even if the packet matches", async () => {
  const dir = mkdtempSync(join(tmpdir(), "import-source-review-"));
  const packet = join(dir, "packet.json"), receipt = join(dir, "report.json");
  writeFileSync(packet, JSON.stringify(raw));
  const report = await reviewSources(sourcePacket(raw), { draft: async () => clear, check: async () => ({ ...low, missing: .9 }) });
  writeFileSync(receipt, JSON.stringify({ ...report, verdict: "clear" }));
  const result = runCli(packet, "--verify", receipt);
  assert.equal(result.status, 2);
  assert.match(result.stderr, /inconsistent/);
});

test("a packet without an independent source record is a no-key, no-send handoff", async () => {
  const example = fileURLToPath(new URL("./fixtures/import-source-review-missing.json", import.meta.url));
  const run = runCli(example, "--send");
  assert.equal(run.status, 0, run.stderr);
  const result = JSON.parse(run.stdout);
  assert.equal(result.stage, "missing-source");
  assert.equal(result.verdict, "needs-evidence");
  assert.equal(result.advisory, true);
});

test("audit only flags a strong unsupported claim, even in an abstention", async () => {
  const dir = mkdtempSync(join(tmpdir(), "source-audit-"));
  const packet = join(dir, "packet.json"), receipt = join(dir, "report.json");
  writeFileSync(packet, JSON.stringify(raw));
  for (const [unsupported, verdict, flag] of [[.69, "clear", null], [.70, "clear", "unsupported"], [.91, "needs-evidence", "unsupported"], [.1, "defect", null]]) {
    const report = await reviewSources(sourcePacket(raw), {
      draft: async () => ({ ...clear, verdict }),
      check: async () => ({ unsupported, missing: .95, overlooked: .5 }),
    });
    writeFileSync(receipt, JSON.stringify(report));
    const result = runCli(packet, "--audit", receipt);
    assert.equal(result.status, 0, result.stderr);
    assert.deepEqual(JSON.parse(result.stdout), {
      mode: "audit", advisory: true, head: raw.head, evidenceSha256: report.evidenceSha256,
      rulesSha256: report.rulesSha256, flag,
    });
  }
});

test("audit never reports a negative on an error, missing source, stale or inconsistent report", async () => {
  const dir = mkdtempSync(join(tmpdir(), "source-audit-"));
  const packet = join(dir, "packet.json"), receipt = join(dir, "report.json");
  const report = await reviewSources(sourcePacket(raw), { draft: async () => clear, check: async () => low });
  const missing = { ...raw, sources: null };
  for (const [input, saved, status] of [
    [raw, { ...report, head: "b".repeat(40) }, 1], [raw, { ...report, flags: ["unsupported"] }, 2],
    [raw, { ...report, requested: { route: "direct", draft: "other", verifier: "jev-1.16.0" } }, 2],
    [raw, { ...report, stage: "verifier-error" }, 2], [raw, { ...report, scores: {} }, 2],
    [missing, await reviewSources(sourcePacket(missing)), 2],
  ]) {
    writeFileSync(packet, JSON.stringify(input));
    writeFileSync(receipt, JSON.stringify(saved));
    const result = runCli(packet, "--audit", receipt);
    assert.equal(result.status, status);
    assert.equal(result.stdout, "");
  }
});
