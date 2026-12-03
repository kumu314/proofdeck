# Verification reference / 验收参考

## Attach the specification to the task card

Use the card's `acceptance` field through `board_task_define` (MCP) or
`Board.defineTask`. Put dispatch instructions in a task book. Older cards
can use the `bridge` fence on the **card description** as a fallback; adding
an `acceptance` object only to the external task-book file is not equivalent.

把验收条件写入任务卡的 `acceptance` 字段，而不是只写在任务书正文或外部文件的围栏内。详见[第一条任务](first-task.md)。

| Type | What it checks |
| --- | --- |
| `fileExists` | A file exists and meets `minBytes`. |
| `countAtLeast` | A JSON number or array length meets `min`. |
| `countOccurrences` | A literal string appears at least `minCount` times. |
| `countMatches` | Two JSON values resolve to equal counts at or above `min`. |
| `referencesExist` | A nonempty list of file references resolves to existing files. |
| `jsonRecordsMatch` | Unique keys and selected fields match a hash-pinned JSON source. |

V1 resolves relative paths from the execution work directory by default
(`acceptance.baseDir` can choose a different root). An unknown check type fails
rather than being skipped. Keep checks tied to the intended artifact: a count
or marker alone can be satisfied without delivering the right content.

## Match records to a known source

Compute the input's SHA-256 **before dispatch** and put it in the card's
specification. The gate checks the pinned input first, then matches the
record arrays by unique key, ignoring row order. It rejects duplicate,
missing or unexpected keys and mismatches in the named fields. Both files
must be inside the acceptance directory; arrays must be nonempty and files
must not exceed 8 MiB. It does not compare unlisted fields or recompute derived
values.

```sh
node -e "const f=require('node:fs'), c=require('node:crypto'); console.log(c.createHash('sha256').update(f.readFileSync('ci-input.json')).digest('hex'))"
```

Example card acceptance field:

```json
{
  "mode": "auto",
  "checks": [
    {
      "type": "jsonRecordsMatch",
      "path": "ci-summary.json", "jsonPath": "$.jobs",
      "withPath": "ci-input.json", "withJsonPath": "$.jobs",
      "withSha256": "<replace with the 64-digit hex SHA-256>",
      "key": "name", "fields": ["conclusion", "html_url"]
    }
  ]
}
```

若 Agent 可以修改输入，把源文件哈希预先写进任务卡，才能识别输入也被改掉的情况。只配置 `conclusion` 和 `html_url` 时，不会同时核对耗时。

## What can close a task?

| Route | What happens with verification enabled |
| --- | --- |
| `auto` | Configured machine checks must pass. Artifact failures may retry, then block. An invalid check specification blocks for the author to fix. |
| `cross` | Runs configured machine checks first, then waits for a cross-review decision. |
| `human` | Goes to a human review queue without machine checks. |
| Optional model judge (V1.5) | On eligible automatic tasks, concerns go to human review. Unavailable judging is logged and skipped; it isn't counted as approval. |

If no runnable acceptance conditions were configured, don't interpret
`done` as machine-verified. Look at the recorded events to see exactly which
checks ran. The local hash chain helps reveal editing or truncation of the
record; it isn't independent proof that an artifact met an unwritten goal.

人工复核、模型评审和机器验收不是同一件事。要判断交付验证到了哪一步，查任务的验收事件，不只看 `done`。
