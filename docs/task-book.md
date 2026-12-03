# Task books — how ProofDeck reads your tasks

A ProofDeck task has two halves:

1. **The card** on the board — title + a **pointer** to the task book file.
2. **The task book file** (under `briefs/`) — the actual instruction text plus a
   ```bridge fence carrying the dispatch metadata.

Why a file? The gating layer evaluates the book's content (risk words, sandbox
requests, auto flags) before dispatch, and the file is what gets archived with
the run for audit. Inline descriptions are treated as pointers only.

## Format

```markdown
<instruction text for the agent>

```bridge
{ "auto": "yes", "risk": "low", "impact": "low" }
```
```

The fence fields:

| Field | Meaning |
|---|---|
| `auto` | `"yes"` → the gate may dispatch automatically (risk words still apply) |
| `risk` | `low` / `medium` / `high` / `critical` — must be in `gating.autoRisk` for auto dispatch |
| `impact` | metadata; `high`/`critical` hits `gating.blockImpact` |
| `agent` | optional — pin the task to a specific face (otherwise first enabled face / autoAssign) |
| `priority` | optional — `P0`…`P3` lane priority |

Configure the default sandbox on the agent in `daemon.config.json`. A legacy YAML front-matter sandbox setting can affect invocation; requests for danger mode still require review.

Set machine checks on the **task card’s `acceptance` field**, not only in the external task book. See [verification](verification.md).

## Lifecycle

1. `proofdeck init` scaffolds `briefs/` with a starter task book.
2. Write the book under the project’s `briefs/` directory, then put the
   pointer on its own line on the card:
   `description: "任务书：briefs/my-task.md"` (or `Task book: briefs/my-task.md`).
   Paths are relative to the directory you started the daemon from. Use an
   explicit absolute path inside that directory’s `briefs/` if you prefer.
   Windows drive-letter paths from existing task cards still work.
3. Start `proofdeck daemon`, then dispatch it with
   `proofdeck assign my-task codex` — or just leave it open;
   `autoAssign` (default on) queues auto-flagged books automatically.
4. The gate runs: risk words → auto/ask/soft; the face executes; the verify
   engine checks acceptance; the verdict lands in the hash chain.

## Gotchas (dogfood-tested)

- **Unreadable or missing book → parked** for operator review. On Linux and
  macOS, a pointer outside the project's `briefs/` (including a symlink
  pointing outside) is not read. The fence is needed for the automatic queue
  opt-in; explicit dispatch still goes through gating and does not override
  risk or approval checks.
- **Relative `workdir` dies twice.** Face workdirs are resolved against the
  daemon BASE at load; the agent's own `-C` resolves again inside the workdir —
  use absolute paths (init normalizes them for you).
- **Codex faces need API-key mode for custom providers.** ChatGPT-account auth
  only serves OpenAI models. Give a face its own `CODEX_HOME` with
  `preferred_auth_method = "apikey"` + a DeepSeek/magpie provider to mix
  account-quota and API-quota faces on one machine.
- **Windows sandbox blocks shell writes by default.** For tasks that must run
  shell commands, set the face `sandbox` accordingly (`workspace-write` allows
  workspace writes; anything broader is gated).
