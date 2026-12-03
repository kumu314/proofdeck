<div align="center">
  <img src="docs/assets/proofdeck-junction.svg" width="112" height="112" alt="ProofDeck logo: agent claims enter an acceptance gate and leave an evidence trail">
  <h1>ProofDeck</h1>
  <p><strong>Proof before done.</strong></p>
  <p>Acceptance checks, task orchestration, and an audit trail for coding agents.</p>
  <p>
    <a href="#try-the-gate-locally"><strong>Run the local demo</strong></a> ·
    <a href="#connect-an-agent">Connect an agent</a> ·
    <a href="#architecture">Architecture</a> ·
    <a href="README.zh-CN.md">简体中文</a>
  </p>
  <p>
    <a href="https://github.com/kumu314/proofdeck/actions/workflows/ci.yml"><img src="https://github.com/kumu314/proofdeck/actions/workflows/ci.yml/badge.svg" alt="CI status"></a>
    <a href="https://www.npmjs.com/package/proofdeck"><img src="https://img.shields.io/npm/v/proofdeck" alt="Published npm version"></a>
    <a href="LICENSE"><img src="https://img.shields.io/badge/license-Apache--2.0-blue" alt="Apache-2.0 license"></a>
  </p>
</div>

## What ProofDeck does

When several coding agents work in parallel, checking their “done” reports can become a job in itself. Set acceptance criteria on each task card. ProofDeck dispatches a configured agent CLI, checks the artifacts, and records what passed, what failed, and what still needs review.

**Use it for** reports, manifests, generated files, and recurring work with repeatable checks. For subjective work or consequential decisions, route the task to a reviewer. ProofDeck complements CI and code review; it does not replace either.

## Try the gate locally

Run from a source checkout with **Node ≥22.13** (Node 24 recommended). The demo needs no dependency install, API key, agent CLI, or background daemon.

```sh
git clone https://github.com/kumu314/proofdeck.git
cd proofdeck
node bin/proofdeck.js demo
```

```text
FAIL: got 1 < 3; task is open.
PASS: 3 ≥ 3; task is done.
Recorded V1 decisions: fail -> pass. Anchored hash chain: OK.
```

<div align="center">
  <img src="docs/assets/demo.gif" width="720" alt="ProofDeck's real verification check returns a short report to the open queue">
</div>

The GIF shows the rejection; the command also runs the correction. Only the agent output is simulated. The verifier, state transitions, SQLite board, and audit events are real; the demo cleans up its temporary files.

## Proof with real data

We used four job records from a [real ProofDeck CI run](https://github.com/kumu314/proofdeck/actions/runs/47150348311) and altered the resulting report to see what each rule would catch.

| Submitted report | Count ≥4 | Match against pinned source |
| --- | :---: | :---: |
| Three jobs | Reject | Reject |
| Four rows, one duplicate replacing a missing job | Pass | Reject |
| Four distinct jobs, one link wrong | Pass | Reject |
| All four jobs and selected fields correct | Pass | Pass |

[`jsonRecordsMatch`](docs/verification.md#match-records-to-a-known-source) pairs rows by a unique key and compares selected fields against a source whose SHA-256 was recorded before dispatch. It catches duplicate, missing, and unexpected keys. It cannot judge fields you did not select or recalculate derived values.

## Architecture

```mermaid
flowchart LR
    T["Task card + brief"] --> D["Local daemon"]
    D --> A["Agent CLI"]
    A --> V["Artifact verification"]
    V --> O["Complete / retry / review"]
    O --> B["SQLite event history"]
```

| Area | What you can use |
| --- | --- |
| **Task board and MCP** | A local SQLite board in WAL mode; MCP operations for reading and writing task state. |
| **Dispatch and recovery** | Priority lanes with aging, capability-based routing, bounded retries with backoff, supply circuit breakers, leases, and a watchdog. |
| **Acceptance and review** | Deterministic artifact checks, optional model review, and cross-review or human review queues. |
| **Evidence and operations** | An append-only SHA-256 event history with a head anchor, replay by sequence number, per-run usage, tracing spans, SLA tracking, and owner digests. |

Follow the code: [Daemon](daemon.js) · [Verification engine](lib/verify.js) · [Scheduler](lib/schedule.js) · [Review routing](lib/review.js) · [Board](board/) · [Agent adapters](lib/adapters/) · [Architecture guide](docs/architecture.md)

The board and verdicts are local. Your configured agent CLI or optional judge can still use its provider's network. Treat the audit chain as evidence about recorded events, not independent proof that a task met an unwritten requirement.

## What counts as done?

| Route | Closure with verification enabled |
| --- | --- |
| `auto` | Configured machine checks must pass. A failing artifact can retry, then block; an invalid rule blocks for the task author to fix. |
| `cross` | Runs configured checks before waiting for a cross-review decision. |
| `human` | Goes to human review without machine checks. |
| Optional model judge | On eligible automatic tasks, a concern goes to human review. If the judge is unavailable, it is logged and skipped; that is not approval. |

The machine checks are scoped to each task:

| Check | Use it to verify |
| --- | --- |
| `fileExists` | An artifact exists and meets a minimum size. |
| `countAtLeast` | A JSON number or array length meets a minimum. |
| `countOccurrences` | A literal marker appears often enough. |
| `countMatches` | Counts agree across two JSON values. |
| `referencesExist` | Listed files exist. |
| `jsonRecordsMatch` | Record keys and selected fields match pinned source data. |

Unknown check types fail. A task with no runnable check is not machine-verified just because its status is `done`; inspect the recorded decisions. See [rule syntax and review behavior](docs/verification.md).

## Connect an agent

From the same source checkout, install dependencies and initialize a local project. **Node 24 recommended.** You also need an agent CLI that runs and authenticates on its own.

```sh
npm ci --omit=optional
node bin/proofdeck.js init
```

1. Configure the CLI entry point in `daemon.config.json`. The [first-task guide](docs/first-task.md) shows a controlled one-task setup without the optional judge.
2. Create the example card with `node docs/examples/create-first-task.mjs`. Its pointer is `briefs/my-first-task.md`; the two acceptance checks live on the card.
3. Run `node bin/proofdeck.js daemon`. In another terminal, run `node bin/proofdeck.js assign my-first-task codex`, then `node bin/proofdeck.js status` to see the recorded result.

[Full walkthrough](docs/first-task.md) · [Task book format](docs/task-book.md) · [Example configuration](config.example.json) · [Reference fleet deployment](examples/fleet/)

## Develop and contribute

The [CI matrix](https://github.com/kumu314/proofdeck/actions/workflows/ci.yml) tests Windows and Ubuntu with both native SQLite and optional `better-sqlite3`. Run `npm test` after installation; the optional backend requires its corresponding dependency. The [changelog](CHANGELOG.md) tracks released behavior, which can differ from the source checkout.

[Contributing](CONTRIBUTING.md) · [Private security reporting](SECURITY.md) · [Brand assets and sharing preview](docs/brand.md) · [Apache-2.0](LICENSE) · [Upstream attribution](NOTICE)

**Related:** [Agent-Evals](https://github.com/kumu314/Agent-Evals) evaluates agent capabilities offline; ProofDeck checks individual tasks at runtime.
