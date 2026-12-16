<p align="center">
  <a href="#本地试跑验收门禁"><img src="docs/assets/proofdeck-social-preview.jpg" width="900" alt="ProofDeck：先验收，再结案。"></a>
</p>

# ProofDeck

**给编码 Agent 用的任务看板：先验收交付物，再标记完成。** 你定义什么算合格，ProofDeck 检查产物、记录裁决；不合格的任务退回，或者转入复核。

[本地试跑](#本地试跑验收门禁) · [真实案例](#为什么只数条目不够) · [接入一个编码 Agent](docs/first-task.md) · [English](README.md)

[![CI](https://github.com/kumu314/proofdeck/actions/workflows/ci.yml/badge.svg)](https://github.com/kumu314/proofdeck/actions/workflows/ci.yml)
[![npm](https://img.shields.io/npm/v/proofdeck)](https://www.npmjs.com/package/proofdeck)
[![License](https://img.shields.io/badge/license-Apache--2.0-blue)](LICENSE)

## 本地试跑验收门禁

从源码运行。**免参数运行需要 Node ≥22.13，推荐 Node 24。** 演示不用安装 npm 依赖，不需要 API Key、Agent CLI 或守护进程。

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

第一次只交 1 条，任务退回；补齐 3 条才结案。产物是样例，验收、任务状态和写入看板的裁决都是真的。演示使用临时 SQLite 看板，退出后会清理。

<details>
<summary>看 7 秒实录</summary>

<img src="docs/assets/demo.gif" width="720" alt="ProofDeck 的机器验收发现数量不够，让已自报完成的任务退回。">

</details>

## 为什么只数条目不够

一次[真实的 ProofDeck CI](https://github.com/kumu314/proofdeck/actions/runs/47150348311) 有四个任务。我们故意漏掉一个任务，用另一个重复项凑满四行：数量检查放行了，逐条对照源数据就能拦住。

| 提交的报告 | 只数条目 | 与固定源数据逐项匹配 |
| --- | --- | --- |
| 只有 3 个任务 | 拒绝 | 拒绝 |
| 4 行，其中一个任务重复 | 通过 | 拒绝 |
| 4 个不同任务，但有一条链接写错 | 通过 | 拒绝 |
| 4 个任务及受检字段都正确 | 通过 | 通过 |

用 [`jsonRecordsMatch`](docs/verification.md#match-records-to-a-known-source) 按唯一键核对报告，与预先记录了 SHA-256 的源文件比对。这个规则要在任务里显式配置，只检查指定字段，不会自行重算衍生值。

## 从派发到结案

1. **定标准。** 给任务卡写上验收条件，把执行要求放进任务书。
2. **派任务。** 本地守护进程调用已配置的编码 Agent CLI。
3. **验交付。** 机器检查失败不会结案；根据结果和配置，任务可以重试、阻塞或等待复核。
4. **留证据。** 验收结果写入带哈希链的看板。事后可以查看哪些项跑了、过了还是没过。

**适合的场景：** 多个 Agent 并行交付报告、清单、结构化数据等有明确合格标准的产物。主观质量仍应人工复核。ProofDeck 可以和 CI 一起用，不替代项目测试，也不替你决定是否接受高风险改动。

**仪式感与爆炸半径成正比。** 低风险任务零仪式直发；高影响工作等人工明确点头。风险分级落在闸口配置里，不靠谁记着。

## 接入一个 Agent

从[第一条有验收条件的任务](docs/first-task.md)开始。指南写了如何建卡、放任务书、配置 CLI 和查看裁决。正式接入需要安装依赖，并且 Agent CLI 自己能登录；模型可能会访问其服务商，和免配置的本地演示不同。

| 想找什么 | 去哪里 |
| --- | --- |
| 检查类型、源文件哈希、「完成」到底代表什么 | [验收参考](docs/verification.md) |
| 任务书、派发字段、任务不启动 | [任务书格式](docs/task-book.md) |
| 调度、SQLite、MCP 和适配器怎么配合 | [架构说明](docs/architecture.md) |
| 参考部署和独立的能力评测 | [示例部署](examples/fleet/) · [Agent-Evals](https://github.com/kumu314/Agent-Evals) |
| Agent 自带的纪律技能 | [Fleet-Discipline](https://github.com/kumu314/Fleet-Discipline) |
| 真实事故叙事的发布闸 | [deid-publish-kit](https://github.com/kumu314/deid-publish-kit) |

四个项目出自同一支个人编码 Agent 舰队：运行时的闸、离线的回归、Agent 随身携带的纪律、出门前的脱敏关。

## 开发与项目状态

目前仍处于早期。CI 在 Windows 和 Linux 上覆盖两种 SQLite 后端。[更新日志](CHANGELOG.md)记录正式版本；主分支源码和 npm 已发布版本不一定同步。

```sh
npm ci --omit=optional
npm test
```

[贡献指南](CONTRIBUTING.md) · [私下报告安全问题](SECURITY.md) · [品牌素材](docs/brand.md) · [Apache-2.0](LICENSE) · [上游署名](NOTICE)
