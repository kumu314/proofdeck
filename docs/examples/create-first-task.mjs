// Create one reviewable card in the default project created by "proofdeck init".
import { existsSync } from "node:fs";
import { resolve } from "node:path";
import { Board } from "../../board/dist/board.js";

const dir = resolve(process.argv[2] ?? ".");
if (!existsSync(resolve(dir, "daemon.config.json")) ||
    !existsSync(resolve(dir, "briefs", "my-first-task.md"))) {
  console.error("Run proofdeck init in the target project first.");
  process.exit(1);
}

const owner = "quickstart-operator";
const board = Board.open({ boardDir: resolve(dir, ".proofdeck"), agent: owner });
try {
  if (board.getTask("my-first-task")) {
    console.log("my-first-task already exists; left unchanged.");
  } else {
    board.defineTask(owner, "my-first-task", {
      title: "Write a hello file",
      description: "Task book: briefs/my-first-task.md",
      riskLevel: "low",
      acceptance: {
        mode: "auto",
        checks: [
          { type: "fileExists", path: "hello.md", minBytes: 1 },
          { type: "countOccurrences", path: "hello.md", text: "it works" },
        ],
      },
    });
    console.log("Created my-first-task with two mechanical checks.");
  }
} finally {
  board.close();
}
