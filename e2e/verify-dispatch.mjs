import assert from "node:assert/strict";
import { spawn, spawnSync } from "node:child_process";
import { existsSync, mkdirSync, mkdtempSync, readFileSync, realpathSync, rmSync, symlinkSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { setTimeout as delay } from "node:timers/promises";
import { fileURLToPath } from "node:url";
import { Board } from "../board/dist/board.js";
import { findDispatchFiles } from "../lib/gating.js";

const repoPath = (path) => fileURLToPath(new URL(`../${path}`, import.meta.url));
const dir = mkdtempSync(join(tmpdir(), "proofdeck-dispatch-"));
const briefs = join(dir, "briefs");
const work = join(dir, "work");
const config = join(dir, "daemon.config.json");
const state = join(dir, "state.json");
const boardDir = join(dir, ".proofdeck");
const stub = join(dir, "fake-codex.mjs");
const identity = "proofdeck-cli"; // exercises the CLI caller's collision fallback

function atBoard(fn) {
  const board = Board.open({ boardDir, agent: "qa" });
  try { return fn(board); }
  finally { board.close(); }
}

let child;
let shutdown;
let log = "";
async function waitFor(check, reason) {
  const end = Date.now() + 25_000;
  while (Date.now() < end) {
    if (child.exitCode !== null || child.signalCode !== null) throw new Error(`daemon exited: ${log}`);
    if (check()) return;
    await delay(50);
  }
  throw new Error(`timeout: ${reason}\n${log}`);
}

try {
  mkdirSync(briefs);
  mkdirSync(work);
  mkdirSync(join(dir, "empty-codex-home"));
  const cfg = JSON.parse(readFileSync(repoPath("config.example.json"), "utf8"));
  cfg.board = { ...cfg.board, dir: boardDir, package: repoPath("board"), identity };
  cfg.http.port = 0;
  Object.assign(cfg.runtime, {
    autoAssign: true, debounceMs: 20, reconcileMs: 200, maxConcurrentTotal: 1,
    watchdog: { enabled: false }, judge: { enabled: false },
    retry: { max: 0 }, stall: { ms: 15_000, startupMs: 15_000 },
  });
  cfg.agents.codex = {
    ...cfg.agents.codex, node: process.execPath, script: stub, workdir: work,
    env: { CODEX_HOME: join(dir, "empty-codex-home") }, timeoutMs: 15_000,
  };
  writeFileSync(config, JSON.stringify(cfg));

  // Harmless local worker exercising the real adapter, stdin, and evidence flow.
  writeFileSync(stub, `
import assert from "node:assert/strict";
import { readFileSync, writeFileSync } from "node:fs";
const prompt = readFileSync(0, "utf8");
const file = /OUTPUT:([a-z-]+[.]txt)/.exec(prompt)?.[1];
assert.ok(file, "no readable task book in prompt");
writeFileSync(file, "verified");
writeFileSync(process.argv[process.argv.indexOf("-o") + 1], "Wrote " + file);
console.log(JSON.stringify({ type: "turn.completed", usage: {input_tokens: 1, output_tokens: 1} }));
`);
  const book = (file, metadata) => [
    `Write this harmless local artifact. OUTPUT:${file}`, "",
    "```bridge", JSON.stringify(metadata), "```", "",
  ].join("\n");
  const manual = join(briefs, "manual with spaces.md");
  const automatic = join(briefs, "auto.md");
  const high = join(briefs, "high.md");
  const outside = join(dir, "outside.md");
  writeFileSync(manual, book("manual.txt", { risk: "low", impact: "low" }));
  writeFileSync(automatic, book("auto.txt", { auto: "yes", risk: "low", impact: "low", agent: "codex" }));
  writeFileSync(high, "Install an optional example.\n" + book("high.txt", { auto: "yes", risk: "high", impact: "high" }));
  writeFileSync(outside, book("outside.txt", { auto: "yes", risk: "low", impact: "low" }));

  assert.equal(findDispatchFiles(["Task book: briefs/manual with spaces.md"], { baseDir: dir })[0], realpathSync(manual));
  if (process.platform !== "win32") {
    symlinkSync(outside, join(briefs, "escape.md"));
    for (const pointer of [outside, "briefs/../outside.md", "briefs/escape.md"]) {
      assert.deepEqual(findDispatchFiles([`Task book: ${pointer}`], { baseDir: dir }), []);
    }
  }

  const add = (key, description, file) => atBoard((b) => b.defineTask("qa", key, {
    title: `Exercise dispatch: ${key}`, description,
    acceptance: { mode: "auto", checks: [{ type: "fileExists", path: file, minBytes: 8 }] },
  }));
  const status = (key) => atBoard((b) => b.getTask(key)?.status);
  const evidence = (key) => atBoard((b) => b.verificationsFor(key).map((v) => v.verdict));

  add("manual", `Task book: "${manual}"`, "manual.txt");
  child = spawn(process.execPath, [repoPath("daemon.js"), config], {
    cwd: dir, env: { ...process.env, PROOFDECK_BASE: dir }, stdio: ["ignore", "pipe", "pipe"],
  });
  shutdown = new Promise((resolve, reject) => {
    child.once("close", resolve);
    child.once("error", reject);
  });
  for (const f of [child.stdout, child.stderr]) f.on("data", (chunk) => { log += chunk; });
  await waitFor(() => /cursor initialized at/.test(log), "daemon startup");

  // The daemon must still ignore events it emitted itself.
  const own = atBoard((b) => {
    b.assign(identity, "manual", "codex");
    return b.timeline(3).find((e) => e.kind === "assign" && e.actor === identity);
  });
  assert.equal(own.kind, "assign");
  await waitFor(() => existsSync(state) &&
    JSON.parse(readFileSync(state, "utf8")).cursor >= own.seq, "daemon to consume its own event");
  assert.equal(status("manual"), "open");
  assert.ok(!existsSync(join(work, "manual.txt")));
  const assignment = spawnSync(process.execPath, [repoPath("bin/proofdeck.js"), "assign", "manual", "codex"], {
    cwd: dir, encoding: "utf8", timeout: 15_000,
  });
  assert.equal(assignment.status, 0, assignment.stderr);
  await waitFor(() => status("manual") === "done", "CLI assignment to run and verify");
  assert.match(log, /queued manual .*from proofdeck-cli-caller/);
  assert.deepEqual(evidence("manual"), ["pass"]);

  add("automatic", "任务书：briefs/auto.md", "auto.txt");
  await waitFor(() => status("automatic") === "done", "fence opt-in to run and verify");
  assert.deepEqual(evidence("automatic"), ["pass"]);

  add("high", "Task book: briefs/high.md", "high.txt");
  await waitFor(() => /high parked/.test(log), "high risk to remain parked");
  assert.ok(!existsSync(join(work, "high.txt")));
  assert.deepEqual(evidence("high"), []);

  atBoard((b) => {
    b.defineTask("qa", "missing", {
      title: "Install an optional example",
      description: "Task book: briefs/not-there.md",
    });
    b.assign("qa", "missing", "codex");
  });
  await waitFor(() => /missing parked/.test(log), "missing task book to remain parked despite a soft keyword");
  assert.deepEqual(evidence("missing"), []);
  assert.equal(atBoard((b) => b.verifyChain().ok), true);

  console.log("PASS manual CLI dispatch, fenced auto-dispatch, approval gating and hash-chain evidence");
} finally {
  if (child && shutdown) {
    if (child.exitCode === null && child.signalCode === null) child.kill();
    await shutdown;
  }
  rmSync(dir, { recursive: true, force: true, maxRetries: 4 });
}
