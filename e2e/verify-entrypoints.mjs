import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { mkdtempSync, existsSync, readFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { fileURLToPath } from "node:url";

const bin = fileURLToPath(new URL("../bin/proofdeck.js", import.meta.url));
const runner = fileURLToPath(new URL("../scripts/run-e2e.mjs", import.meta.url));
const temp = mkdtempSync(join(tmpdir(), "proofdeck-entry-"));
const run = (file, ...args) => spawnSync(process.execPath, [file, ...args], { cwd: temp, encoding: "utf8" });
try {
  const empty = run(runner, "no-such-suite-in-this-package");
  assert.equal(empty.status, 2, empty.stdout + empty.stderr);
  assert.match(empty.stderr, /nothing was tested/);
  assert.doesNotMatch(empty.stdout, /GREEN/);
  for (const args of [["init"], ["init", "--force"], ["init", "--force", "named"], ["init", "named", "--force"]]) {
    const result = run(bin, ...args);
    assert.equal(result.status, 0, result.stdout + result.stderr);
  }
  assert.ok(existsSync(join(temp, "daemon.config.json")));
  assert.ok(existsSync(join(temp, "named", "daemon.config.json")));
  assert.ok(!existsSync(join(temp, "--force")));
  assert.notEqual(run(bin, "init", "named").status, 0);
  assert.notEqual(run(bin, "init", "--typo").status, 0);
  assert.ok(!existsSync(join(temp, "--typo")));
  const manifest = JSON.parse(readFileSync(new URL("../package.json", import.meta.url)));
  const lock = JSON.parse(readFileSync(new URL("../package-lock.json", import.meta.url)));
  assert.equal(lock.version, manifest.version);
  for (const field of ["engines", "bin", "version"]) assert.deepEqual(lock.packages[""][field], manifest[field]);
  console.log("PASS empty suite fails closed; init target and package metadata are consistent");
} finally {
  rmSync(temp, { recursive: true, force: true });
}
