import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { mkdtempSync, readdirSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { runDemo } from "../lib/demo.js";

const bin = fileURLToPath(new URL("../bin/proofdeck.js", import.meta.url));
const root = mkdtempSync(join(tmpdir(), "proofdeck-demo-test-"));
const sandbox = join(root, "temp");
try {
  // The CLI should not read or modify a project in the caller's directory.
  writeFileSync(join(root, "daemon.config.json"), "not even JSON");
  const env = { ...process.env, TMPDIR: root, TMP: root, TEMP: root };
  const demo = spawnSync(process.execPath, [bin, "demo"], {
    cwd: root, env, encoding: "utf8", timeout: 30_000,
  });
  assert.equal(demo.status, 0, demo.stderr || String(demo.error));
  const first = demo.stdout.indexOf("FAIL: got 1 < 3; task is open.");
  const second = demo.stdout.indexOf("PASS: 3 ≥ 3; task is done.");
  const evidence = demo.stdout.indexOf("Recorded V1 decisions: fail -> pass. Anchored hash chain: OK.");
  assert.ok(first >= 0 && first < second && second < evidence, demo.stdout);
  assert.deepEqual(readdirSync(root), ["daemon.config.json"]);

  // A bad correction must stop on the real verifier without announcing success.
  const lines = [];
  await assert.rejects(runDemo({ correctedItems: 2, print: (line) => lines.push(line) }), /corrected report did not pass/);
  assert.ok(lines.includes("FAIL: got 2 < 3; task is blocked."));
  assert.ok(!lines.some((line) => line.includes("task is done") || line.includes("hash chain: OK")));

  // Exercise the CLI's nonzero exit when its own setup fails, without a test flag.
  writeFileSync(sandbox, "a file, not a temp directory");
  const broken = spawnSync(process.execPath, [bin, "demo"], {
    cwd: root, env: { ...env, TMPDIR: sandbox, TMP: sandbox, TEMP: sandbox },
    encoding: "utf8", timeout: 30_000,
  });
  assert.equal(broken.status, 1, broken.stderr || String(broken.error));
  assert.match(broken.stderr, /ProofDeck demo failed:/);
  assert.doesNotMatch(broken.stdout, /hash chain: OK/);
  console.log("PASS demo rejects short reports, records both decisions, and cleans up");
} finally {
  rmSync(root, { recursive: true, force: true });
}
