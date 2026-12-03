// Offline walkthrough of the V1 gate. Only the agent's output is simulated.
import { mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import * as board from "./board.js";
import { Store } from "./store.js";
import { applyVerifyFail, applyVerifyPass, evaluateAcceptance } from "./verify.js";

const KEY = "demo-report";
const ACTOR = "demo-gate";
const AGENT = "sample-agent";
const MIN = 3;
const REPORT = "report.json";

export async function runDemo({ print = console.log, correctedItems = MIN } = {}) {
  const root = mkdtempSync(join(tmpdir(), "proofdeck-demo-"));
  try {
    await board.init(fileURLToPath(new URL("../board", import.meta.url)));
    const store = new Store(join(root, "state.json"));
    await board.withBoard({ dir: join(root, "board"), identity: ACTOR }, (b) => {
      board.defineTask(b, ACTOR, KEY, {
        title: "Deliver a report with at least 3 items",
        acceptance: {
          mode: "auto",
          checks: [{ type: "countAtLeast", path: REPORT, jsonPath: "$.items", min: MIN }],
        },
      });
      print("ProofDeck demo: sample agent output, real V1 checks (no model or daemon).");
      print("Acceptance: report.json must contain at least 3 items.");

      function submit(count) {
        board.claim(b, AGENT, KEY);
        writeFileSync(join(root, REPORT), JSON.stringify({
          items: Array.from({ length: count }, (_, i) => ({ id: i + 1 })),
        }), "utf8");
        print(`Sample agent reports done with ${count} item(s).`);

        const task = b.getTask(KEY);
        const result = evaluateAcceptance({ acceptance: task?.acceptance, baseDir: root });
        if (!result) throw new Error("No V1 acceptance checks ran.");
        if (result.pass) {
          applyVerifyPass({ b, io: board, ID: ACTOR, key: KEY, v: result });
          board.done(b, ACTOR, KEY);
        } else {
          applyVerifyFail({
            b, io: board, store, ID: ACTOR, owner: ACTOR, key: KEY, agent: AGENT,
            task, v: result, maxAttempts: 1, baseMs: 1000, maxDelayMs: 1000,
            holdBase: 1000, holdMax: 1000, now: Date.now(),
          });
        }
        const status = b.getTask(KEY)?.status;
        print(`${result.pass ? "PASS" : "FAIL"}: ${result.checks[0].evidence}; task is ${status}.`);
        return { pass: result.pass, status };
      }

      const first = submit(1);
      if (first.pass || first.status !== "open") throw new Error("The short report was not returned to open.");
      const second = submit(correctedItems);
      if (!second.pass || second.status !== "done") throw new Error("The corrected report did not pass.");

      // Board returns newest first; display the actual stored decisions in time order.
      const events = board.verificationsFor(b, KEY).reverse();
      const verdicts = events.map((event) => event.verdict).join(" -> ");
      if (verdicts !== "fail -> pass" || events.some((event) => event.level !== "V1")) {
        throw new Error("The board did not record both V1 decisions.");
      }
      const chain = b.verifyChain();
      if (!chain.ok || !chain.anchored) throw new Error("The board's anchored hash chain did not verify.");
      print(`Recorded V1 decisions: ${verdicts}. Anchored hash chain: OK.`);
    });
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
}
