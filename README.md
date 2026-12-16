<p align="center">
  <a href="#try-the-gate-locally"><img src="docs/assets/proofdeck-social-preview.jpg" width="900" alt="ProofDeck. Proof before done."></a>
</p>

# ProofDeck

**A task board for coding agents, with acceptance checks before a task can be marked done.** Give a task a checkable definition of done. ProofDeck checks the artifacts, records the verdict in an audit trail, and sends failed work back or routes it for review.

[Try the demo](#try-the-gate-locally) · [See a real example](#why-counting-isnt-enough) · [Connect an agent](docs/first-task.md) · [简体中文](README.zh-CN.md)

[![CI](https://github.com/kumu314/proofdeck/actions/workflows/ci.yml/badge.svg)](https://github.com/kumu314/proofdeck/actions/workflows/ci.yml)
[![npm](https://img.shields.io/npm/v/proofdeck)](https://www.npmjs.com/package/proofdeck)
[![License](https://img.shields.io/badge/license-Apache--2.0-blue)](LICENSE)

## Try the gate locally

From a source checkout. **Node ≥22.13 without extra flags; Node 24 recommended.** No dependency install, API key, agent CLI or daemon is needed to run the demo.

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

The outputs are samples. The verifier, state transitions, and recorded decisions are real. The demo uses a temporary SQLite board and cleans it up when it exits.

<details>
<summary>Watch the seven-second recording</summary>

<img src="docs/assets/demo.gif" width="720" alt="ProofDeck returns a falsely completed task to open after a real verification check fails.">

</details>

## Why counting isn't enough

In a [real ProofDeck CI run](https://github.com/kumu314/proofdeck/actions/runs/47150348311), our report had to cover four jobs. A count-only check accepted a deliberately altered report with one job repeated and another missing. The source-matching check rejected it.

| Submitted report | Count only | Match to the pinned source |
| --- | --- | --- |
| Three jobs | Reject | Reject |
| Four rows, one job duplicated | Pass | Reject |
| Four distinct jobs, one link wrong | Pass | Reject |
| All four jobs and the checked fields match | Pass | Pass |

Use [`jsonRecordsMatch`](docs/verification.md#match-records-to-a-known-source) to compare unique keys and selected fields against a SHA-256-pinned input. Checks are opt-in per task. Unlisted fields and derived values are outside that check.

## How it works

1. **Define.** Attach an acceptance spec to the task card and write its brief.
2. **Run.** The local daemon dispatches an enabled coding-agent CLI.
3. **Verify.** The gate checks artifacts. Failed checks prevent closure; tasks can retry, block, or wait for review depending on the result and configuration.
4. **Record.** The board stores verification events in a hash chain. You can inspect what passed, what failed, and which checks actually ran.

**Best fit:** parallel coding-agent workflows with outputs you can inspect, such as generated reports, manifests, and other deliverables with clear acceptance criteria. For subjective work, use a human review mode. ProofDeck runs alongside your CI; it does not replace your test suite or your review of risky changes.

**Ceremony scales with blast radius.** Low-risk tasks dispatch without ceremony; high-impact work waits for explicit human sign-off. Risk tiers live in the gate config, not in anyone's memory.

## Connect an agent

Start with [one verified task](docs/first-task.md). That walkthrough creates a real card, points it at a local brief, configures a CLI, and shows where to read the result. The orchestrator needs its dependencies and an authenticated agent CLI; unlike the demo, the agent may use its model provider's network.

| If you need… | Start here |
| --- | --- |
| Verification types, source hashing, or the exact meaning of `done` | [Verification reference](docs/verification.md) |
| Task books, dispatch metadata, or missing-book troubleshooting | [Task book format](docs/task-book.md) |
| Scheduler, local SQLite board, MCP, or adapter architecture | [Architecture](docs/architecture.md) |
| A reference deployment or an independent capability benchmark | [Example fleet](examples/fleet/) · [Agent-Evals](https://github.com/kumu314/Agent-Evals) |
| Discipline skills for the agents themselves | [Fleet-Discipline](https://github.com/kumu314/Fleet-Discipline) |
| Publishing gate for real incident prose | [deid-publish-kit](https://github.com/kumu314/deid-publish-kit) |

These four projects come from one personal coding-agent fleet: runtime gates, offline regression evidence, the skills agents carry, and a redaction gate at the exit.

## Development and status

This is an early-stage tool. Windows and Linux are covered by the CI matrix on both SQLite backends. The [changelog](CHANGELOG.md) is the release record; the current source and the npm package can differ.

```sh
npm ci --omit=optional
npm test
```

[Contributing](CONTRIBUTING.md) · [Private security reporting](SECURITY.md) · [Brand assets](docs/brand.md) · [Apache-2.0](LICENSE) · [Upstream attribution](NOTICE)
