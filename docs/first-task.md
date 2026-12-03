# Run one verified task / 接入第一条有验收的任务

Use this after the [no-install demo](../README.md#try-the-gate-locally). This
walkthrough starts a real daemon and invokes an agent you already have working.
Use a fresh source checkout on Windows or Linux with Node 24 recommended.

先跑[免配置演示](../README.zh-CN.md#本地试跑验收门禁)。这份指南会启动真实的守护进程，并调用你已配置好、能独立运行的 Agent CLI。建议用 Windows 或 Linux 上的新源码副本，Node 24。

## 1. Initialize / 初始化

From the checkout root:

```sh
npm ci --omit=optional
node bin/proofdeck.js init
```

This creates `daemon.config.json`, a local board in `.proofdeck/`,
`briefs/my-first-task.md`, and an agent working directory under `workdirs/`.
The starter brief asks the agent to write `hello.md` containing `it works`.

## 2. Configure one CLI / 配置一个 CLI

In `daemon.config.json`:

- Point `agents.codex.script` to the real Codex CLI's JavaScript entry point for the default `agents.codex.node: "node"` launcher. Use an absolute path. Check that the CLI can run and authenticate on its own.
- For this one manual run, set `runtime.autoAssign` to `false` and `runtime.judge.enabled` to `false`. Leave `runtime.verify.enabled` on. That isolates the machine checks and avoids a second model call for review.
- Keep work in the scoped project work directory. Don't put credentials in the task book or commit the generated config or control token.

中文要点：填本机 CLI 入口的绝对路径，并先确认它能单独调用模型。这一轮手动派发、不启用模型评审，但保留机器验收。不要把密钥写进任务书或提交到仓库。

## 3. Create, dispatch, inspect / 建卡、派发、核对

In the checkout root, create the card and start the daemon:

```sh
node docs/examples/create-first-task.mjs
node bin/proofdeck.js daemon
```

The example attaches two card-level checks: a nonempty `hello.md` and at
least one literal occurrence of `it works`. It leaves an existing card alone.
Once the daemon has started, use a second terminal in the same checkout:

```sh
node bin/proofdeck.js assign my-first-task codex
node bin/proofdeck.js status
```

Look for one `done` task and a verification event in the status output. For the
details, inspect the card and the workspace:

```sh
node board/dist/cli.js --board .proofdeck --as quickstart-operator task show my-first-task --json
```

The artifact should be in `workdirs/codex/hello.md`. If the task is still open
or parked, look in the daemon output first: check the task-book pointer and the
configured CLI entry before changing acceptance rules. Exit the daemon with
Ctrl+C when finished. See the [task book reference](task-book.md) and
[verification reference](verification.md) for more.

验收完成后应能看到 `done`、验证事件和工作目录中的 `hello.md`。
若任务没动，先查守护进程输出里的路径、配置和审批提示，不要先降低验收标准。
