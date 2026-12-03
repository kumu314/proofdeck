import assert from "node:assert/strict";
import { mkdtempSync, mkdirSync, rmSync, symlinkSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { createHash } from "node:crypto";
import { evaluateAcceptance } from "../lib/verify.js";

const outer = mkdtempSync(join(tmpdir(), "proofdeck-records-"));
const root = join(outer, "work");
mkdirSync(root);
const source = [
  { name: "windows-native", conclusion: "success", stats: { seconds: 26 } },
  { name: "windows-legacy", conclusion: "success", stats: { seconds: 28 } },
  { name: "linux-native", conclusion: "success", stats: { seconds: 55 } },
  { name: "linux-legacy", conclusion: "success", stats: { seconds: 62 } },
];
const json = (rows) => JSON.stringify({ jobs: rows });
const hash = (text) => createHash("sha256").update(text).digest("hex");
const sourcePath = join(root, "input.json");
const outputPath = join(root, "report.json");
const save = (rows) => writeFileSync(outputPath, json(rows));
const check = {
  type: "jsonRecordsMatch", path: "report.json", jsonPath: "$.jobs",
  withPath: "input.json", withJsonPath: "$.jobs", withSha256: hash(json(source)),
  key: "name", fields: ["conclusion", "stats"],
};
const result = (extra = {}) =>
  evaluateAcceptance({ baseDir: root, acceptance: { checks: [{ ...check, ...extra }] } }).checks[0];
try {
  writeFileSync(sourcePath, json(source));
  save(source.toReversed());
  assert.equal(result().pass, true);

  save([...source.slice(0, 3), source[0]]);
  assert.match(result().evidence, /重复/);
  assert.equal(result().pass, false, "a duplicate must not substitute for the omitted job");

  save(source.slice(1));
  assert.match(result().evidence, /唯一记录数不一致/);
  save([...source, { ...source[0], name: "extra" }]);
  assert.match(result().evidence, /唯一记录数不一致/);

  save([...source.slice(0, 3), { ...source[3], name: "made-up-job" }]);
  assert.match(result().evidence, /缺少源数据/);
  save([{ ...source[0], stats: { seconds: 15 } }, ...source.slice(1)]);
  assert.match(result().evidence, /字段 stats 不一致/);
  save([{ name: source[0].name, conclusion: "success" }, ...source.slice(1)]);
  assert.match(result().evidence, /缺少字段 stats/);
  save([{ ...source[0], name: null }, ...source.slice(1)]);
  assert.match(result().evidence, /键须为/);

  save(source);
  assert.equal(result({ jsonPath: "$.jobs[*]" }).invalid, true);
  assert.equal(result({ fields: [] }).invalid, true);
  assert.equal(result({ fields: ["stats", "stats"] }).invalid, true);
  assert.equal(result({ withSha256: "" }).invalid, true);
  assert.equal(result({ withPath: "../outside.json" }).invalid, true);
  assert.equal(result({ withPath: join(outer, "outside.json") }).invalid, true);
  assert.equal(result({ path: "input.json" }).invalid, true);

  writeFileSync(join(outer, "outside.json"), json(source));
  try {
    symlinkSync(join(outer, "outside.json"), join(root, "link.json"), "file");
    assert.match(result({ withPath: "link.json" }).evidence, /不在验收目录内/);
  } catch (e) {
    if (process.platform !== "win32" || !["EPERM", "EACCES"].includes(e.code)) throw e;
  }

  const changed = source.map((row) => ({ ...row, conclusion: "failure" }));
  writeFileSync(sourcePath, json(changed));
  save(changed);
  assert.match(result().evidence, /SHA-256 不符/, "rewriting both files must not pass");
  writeFileSync(sourcePath, json(source));
  writeFileSync(outputPath, "not json");
  assert.equal(result().pass, false);
  console.log("PASS source matching blocks duplicate, absent, extra, altered, and unpinned records");
} finally {
  rmSync(outer, { recursive: true, force: true });
}
