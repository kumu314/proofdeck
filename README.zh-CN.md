<div align="center">
  <img src="docs/assets/proofdeck-junction.svg" width="112" height="112" alt="ProofDeck 标志：Agent 自报经过验收关口，留下可查的证据">
  <h1>ProofDeck</h1>
  <p><strong>先验收，再结案。</strong></p>
  <p>为编码 Agent 提供任务编排、交付验收和证据记录。</p>
  <p>
    <a href="#本地试跑验收门禁"><strong>本地试跑 Demo</strong></a> ·
    <a href="#接入一个-agent">接入一个 Agent</a> ·
    <a href="#工程架构">工程架构</a> ·
    <a href="README.md">English</a>
  </p>
  <p>
    <a href="https://github.com/kumu314/proofdeck/actions/workflows/ci.yml"><img src="https://github.com/kumu314/proofdeck/actions/workflows/ci.yml/badge.svg" alt="CI 状态"></a>
    <a href="https://www.npmjs.com/package/proofdeck"><img src="https://img.shields.io/npm/v/proofdeck" alt="npm 已发布版本"></a>
    <a href="LICENSE"><img src="https://img.shields.io/badge/license-Apache--2.0-blue" alt="Apache-2.0 许可证"></a>
  </p>
</div>

## ProofDeck 解决什么

几个编码 Agent 并行做事时，逐个核对它们的「已完成」本身就会变成一份工作。你把验收条件写在任务卡上，ProofDeck 调用已配置的 Agent CLI，按条件检查交付物，并记录哪些通过、哪些失败、哪些需要复核。

**适用场景：** 批量生成报告、清单、结构化数据和其他有明确合格标准的产物。主观质量或影响较大的改动留给人复核。ProofDeck 可以与 CI 和代码评审一起用，不替代它们。

## 本地试跑验收门禁

从源码运行。**需要 Node ≥22.13，推荐 Node 24。** 演示不用安装 npm 依赖，不需要 API Key、Agent CLI 或后台守护进程。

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
  <img src="docs/assets/demo.gif" width="720" alt="ProofDeck 的真实检查发现报告条目不足，将任务退回待处理">
</div>

动图展示了退回的那一轮，运行命令还能看到补齐后结案的那一轮。Agent 的交付物是样例，验收引擎、状态流转、SQLite 看板和证据记录都是真的。结束后会清理临时文件。

## 真实案例：数量对了，内容呢？

我们用一次[真实的 ProofDeck CI](https://github.com/kumu314/proofdeck/actions/runs/47150348311) 的四个任务生成汇总，再改动报告，试验两种规则各能拦住什么。

| 提交的报告 | 条目数 ≥4 | 按固定源数据逐条验收 |
| --- | :---: | :---: |
| 只有 3 个任务 | 拒绝 | 拒绝 |
| 4 行，其中一项重复、另一项缺失 | 通过 | 拒绝 |
| 4 个不同任务，但一条链接写错 | 通过 | 拒绝 |
| 4 个任务及受检字段都正确 | 通过 | 通过 |

[`jsonRecordsMatch`](docs/verification.md#match-records-to-a-known-source) 按唯一键逐条比对，并核对派发前记录的源文件 SHA-256。它能发现重复、缺失、多余的键，以及指定字段不一致；没有列进规则的字段不验，也不会自行重算衍生值。

## 工程架构

```mermaid
flowchart LR
    T["任务卡 + 任务书"] --> D["本地守护与调度"]
    D --> A["Agent CLI"]
    A --> V["验收产物"]
    V --> O["结案 / 重试 / 复核"]
    O --> B["SQLite 事件记录"]
```

| 层 | 提供什么 |
| --- | --- |
| **看板与 MCP** | 本地 SQLite（WAL 模式）保存任务状态；Agent 可以通过 MCP 读写看板。 |
| **派发与故障处理** | 优先级队列及等待提权、按能力路由、带退避的有限重试、Agent 供应故障熔断、租约和看门狗。 |
| **验收与复核** | 确定性检查、可选模型评审、交叉复核和人工复核。 |
| **证据与日常运维** | 追加式 SHA-256 事件链和链头锚点、按序号回放、单次用量、运行追踪（spans）、SLA 跟踪与负责人摘要。 |

源码入口：[守护进程](daemon.js) · [验收引擎](lib/verify.js) · [调度器](lib/schedule.js) · [复核路由](lib/review.js) · [看板](board/) · [Agent 适配器](lib/adapters/) · [架构说明](docs/architecture.md)

看板和裁决存本地；已配置的 Agent CLI 或可选模型评审仍可能访问服务商网络。哈希链能帮助核查记录是否被改动，不能证明没写进验收条件的要求已经满足。

## 什么才算完成

| 路线 | 启用验收后的结案条件 |
| --- | --- |
| `auto` | 必须通过已配置的机器检查。产物不合格可以退回重试，重试耗尽后阻塞；规则本身写错则等待任务作者修正。 |
| `cross` | 先跑已配置的检查，再等待交叉复核。 |
| `human` | 直接进入人工复核，不执行机器检查。 |
| 可选模型评审 | 符合条件的自动任务若被模型判为存疑，转人工复核。评审不可用时会记录并跳过，不算评审通过。 |

机器检查按任务配置：

| 检查 | 用来验什么 |
| --- | --- |
| `fileExists` | 文件存在，并达到最小体积。 |
| `countAtLeast` | JSON 数值或数组长度达到下限。 |
| `countOccurrences` | 某段字面文本至少出现指定次数。 |
| `countMatches` | 两份 JSON 的计数一致。 |
| `referencesExist` | 清单引用的文件都存在。 |
| `jsonRecordsMatch` | 报告按唯一键匹配固定源数据，指定字段一致。 |

未知的检查类型会失败。没配置可运行的验收条件，即使任务显示 `done`，也不能当作机器已经验过。以验收事件为准。详见[规则参数与复核行为](docs/verification.md)。

## 接入一个 Agent

在源码目录里安装依赖并初始化。**建议 Node 24**，另外需要一个已配置好、能独立运行的 Agent CLI。

```sh
npm ci --omit=optional
node bin/proofdeck.js init
```

1. 在 `daemon.config.json` 指定 CLI 入口。[第一条任务指南](docs/first-task.md)提供关闭可选模型评审的试跑配置。
2. 运行 `node docs/examples/create-first-task.mjs` 建卡。任务书是 `briefs/my-first-task.md`，两条验收规则写在卡片上。
3. 运行 `node bin/proofdeck.js daemon`。另开终端运行 `node bin/proofdeck.js assign my-first-task codex`，再用 `node bin/proofdeck.js status` 查看裁决。

[完整接入步骤](docs/first-task.md) · [任务书格式](docs/task-book.md) · [配置样例](config.example.json) · [多 Agent 部署参考](examples/fleet/)

## 开发与贡献

[CI 矩阵](https://github.com/kumu314/proofdeck/actions/workflows/ci.yml)覆盖 Windows、Ubuntu，在原生 SQLite 和可选的 `better-sqlite3` 后端分别测试。安装后可以运行 `npm test`；使用可选后端须另装对应依赖。[更新日志](CHANGELOG.md)记录正式发行版本，npm 与当前源码可能不同步。

[贡献指南](CONTRIBUTING.md) · [私下报告安全问题](SECURITY.md) · [品牌素材与分享横图](docs/brand.md) · [Apache-2.0](LICENSE) · [上游署名](NOTICE)

**相关项目：** [Agent-Evals](https://github.com/kumu314/Agent-Evals) 离线评估 Agent 的能力；ProofDeck 在运行时验收每一条任务。
