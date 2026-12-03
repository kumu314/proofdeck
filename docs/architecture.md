# Architecture / 架构

```mermaid
flowchart LR
    A["Task card + brief"] --> B["Local daemon / scheduler"]
    B --> C["Configured coding-agent CLI"]
    C --> D["V1 artifact checks"]
    D --> E["Close, retry, block, or queue review"]
    E --> F["SQLite board + verification history"]
```

ProofDeck runs a local daemon and uses a vendored SQLite task board. It passes
task prompts to agent adapters over stdin, which avoids shell-argument
encoding problems with long multilingual prompts. An agent's model
provider and login remain separate from the local board.

ProofDeck 的守护进程与看板在本机；Agent 是否联网由其 CLI 与模型提供方决定。

| Component | Source / purpose |
| --- | --- |
| Daemon and scheduler | [daemon.js](../daemon.js), [lib/schedule.js](../lib/schedule.js): task routing, priority aging, retry backoff, and configuration. |
| Acceptance and review | [lib/verify.js](../lib/verify.js), [lib/judge.js](../lib/judge.js), [lib/review.js](../lib/review.js): deterministic checks, optional model judgment, and review routing. |
| Board and MCP | [board/](../board/): a modified distribution of Octopus Blackboard. It stores task state and events in SQLite, exposes board operations through MCP, and can verify its local hash chain. |
| Agent adapters | [lib/adapters/](../lib/adapters/): CLI-specific invocation, output collection and usage. The task prompt goes through stdin. |
| Operations | Leases, watchdogs, runtime reconciliation, replay, and per-run usage are available for configured deployments. See the [example fleet](../examples/fleet/) and [example config](../config.example.json). |

The CI workflow exercises both Windows and Linux with the built-in SQLite
backend and the optional `better-sqlite3` backend. For the no-install demo,
use Node ≥22.13 without flags; Node 24 is the recommended runtime for the
walkthrough. A working legacy SQLite backend is a separate setup.

For operating and acceptance details, see [task books](task-book.md) and
[verification](verification.md). See [NOTICE](../NOTICE) for attribution.
