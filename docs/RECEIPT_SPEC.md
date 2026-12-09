# 回执字段契约（Review Receipt Spec v1）

一份回执 = 一次异构复核的**可校验凭证**。目标：只靠回执本身 + 原始输出，就能证明
「谁审的、审了什么、审的版本是不是现在这版、结论是什么」，且**无法事后补写**。

## 0 四个必须钉死的定义（否则契约不可证伪）

| 定义 | 取值 | 为什么 |
| :--- | :--- | :--- |
| `reviewed` 的类型与基准 | `{ 绝对路径: sha256 }`，**基准 = 派工单登记的 files**，且必须与入账终版一致 | 否则"覆盖"无从判断，`pass` 可以与未覆盖并存 |
| `canary` 谁生成 | **派活方在派发时生成并登记**（连同 `task_id`、时间戳）；被审方只负责回显 | 让 canary 变成"我确实读到了这批材料"的证据，而非双方互抄 |
| 重放键 | `(task_id, canary, files_hash)` 三元组 | 只锁 `task_id::canary` 时，换一套 files 就能复用同一张回执 |
| 行数口径（绿道 30 行） | `git diff --numstat` 的 insertions+deletions 合计；**排除**锁文件与生成物（`package-lock.json`/`*.lock`/`dist/**`/二进制） | 否则"刚好 30 行"永远取决于怎么数 |
| `可逆` 的判据 | **已备份且可一条命令回滚**（如 `git stash` 或目录副本 + 校验和），不是"感觉能撤" | 发布物不含宿主的写前闸，必须自证可回滚 |

## 0.1 单人可以自产三件套（明说，不装）

`raw`、回执、`raw_sha256` 三者同由一人产出时，字段层全过而实质未审——这是**所有回执体系的共同上限**，本仓不掩盖。
缓解只有两条：① 异构席与被审方**异族**（`--require-external` 强制）；② 抽样 1/5 强制第二席。
两条都绕过的人，本质是在自欺，任何校验器都救不了。

## 1 顶层结构

```json
{
  "reviewer": "reviewer-model-id",
  "executor": "executor-model-id",
  "author": "author-model-id",
  "reviewer_kind": "external",
  "verdict": "pass",
  "blockers": [],
  "scope": "full-text",
  "canary": "C-7f3a",
  "reviewed": {
    "D:/work/proj/src/a.mjs": "<sha256>",
    "D:/work/proj/docs/b.md": "<sha256>"
  },
  "run": {
    "task_id": "T-20261209-01",
    "cli": "channel-a",
    "raw_sha256": "<sha256 of raw output file>"
  },
  "raw_path": "D:/work/proj/reviews/raw.txt"
}
```

## 2 七必填（缺一即拒）

| 字段 | 类型 | 判据 |
| :--- | :--- | :--- |
| `reviewer` | string | 整串命中你名册里的别名；不许前缀名、不许自造 |
| `executor` | string | 同上；且 **≠ reviewer** |
| `verdict` | enum | 只认 `pass` / `fail` / `conditional`；**只有 `pass` 是放行态**（格式合规的非 `pass` 回执退出码 4，不是 0） |
| `blockers` | string[] | `pass` 时必须为空数组；`fail` 时必须非空；`conditional` 另需非空 `conditions: string[]` |
| `scope` | enum | 只认 `abstract-only` / `full-text` / `partial` / `all` |
| `canary` | string | 必须与原始输出中出现的 canary 一致 |
| `reviewed` | object | `{被审文件绝对路径: sha256}`；**必须覆盖全部被审文件** |

## 3 `run`（防伪三键）

| 字段 | 判据 |
| :--- | :--- |
| `task_id` | 非空、自行生成；与 canary 组成唯一键，**同一键二次使用即 `receipt_replayed`** |
| `cli` | 必须在名册内；且与 `reviewer` 同族 |
| `raw_sha256` | 由**派活方**对 `raw_path` 实测后写入；被审方在只读模式下算不了自己的哈希 |

`raw_path` 指向的原始输出里必须**同时包含**：canary、一份与回执**逐键同值**的 JSON。缺键即 `receipt_not_from_raw`——这是"回执不是事后编的"的唯一证据。

## 4 conditional 与 next_plan

`verdict: "conditional"` 必须另带 `conditions: string[]`。

`verdict: "fail"` 必须带审计方出具的 `next_plan`（5 键，纯对象）：

```json
{
  "next_plan": {
    "root_cause": "一行话根因，不许写'需要进一步分析'",
    "changes": ["改动 1", "改动 2"],
    "witness_argv": ["node", "test/x.mjs", "--case", "3"],
    "regression_scope": "只跑 test/x.mjs 全量",
    "out_of_scope": "不碰构建脚本"
  }
}
```

校验点：

- 键**恰好** 5 个（多一个少一个都拒）；
- `changes` 1–3 条，每条单行非空；
- `witness_argv` 首词不许是 `echo` / `true` / `tbd` / `todo` / `placeholder`，且必须命中**派活方事先批准的证人名单**；
- 缺 `next_plan` 的 `fail` 记 `fail_without_next_plan`：升级方案不收，但**原 `fail` 仍计入失败轮次**。

## 5 异构约束（`--require-external`）

- `reviewer_kind` 必须是 `external`；`builtin` / `subagent` 一律拒；
- `author`（缺省回退 `executor`）与 `reviewer` **必须异族**；
- 同模型开第二会话属同族，**不满足**本约束，可用于抓漏，不可用于放行。

## 6 抽样：1/5 强制第二席

```
bucket = parseInt(sha256( sorted(被审文件绝对路径) 各自的 sha256 以 "|" 拼接 ).slice(0, 8), 16) % 5
```

- `bucket === 0` ⇒ 必须有 `second_reviewer`，且与 **起草者 / 执行者 / 主审** 三者都不同；
- 抽样不可由调用方关闭（不许传 0 / -1 / 改名绕过）；
- 抽样基准必须是**派工单登记时的 files 快照**；入账时比对回执/终版 files 与快照，不一致记 `sampling_dodged`（强制第二席，不接受解释）。
- **改 `--files` 清单来躲抽样 = 规避规则**，不做。

## 7 建议的拒绝码

| 码 | 含义 |
| :--- | :--- |
| `missing_field:<k>` | 七必填缺项 |
| `unknown_seat_family` | `reviewer` 不在别名表（常见：写了平台名或带前缀的自造名） |
| `reviewed_file_missing` / `reviewed_not_a_file` | 路径不存在或不是文件 |
| `reviewed_sha_mismatch` | 指纹与盘上文件不一致（**产物漂移**，最高频的假绿） |
| `receipt_not_from_raw` | raw 内无同字段 JSON |
| `receipt_replayed` | `task_id::canary` 复用 |
| `sampled_needs_second_reviewer` | 抽样命中但无有效二席 |
| `fail_without_next_plan` | `fail` 无有效 5 键方案 |
| `files_required` | 没传 `--files`（**信任基准必须由派活方给**） |
| `sampling_dodged` | `reviewed` 出现 `--files` 之外的文件（多报一条即可重掷抽样桶与重放键） |
| `run_cli_not_in_roster` | `run.cli` 不在 `--roster` 的 `clis` 列表 |
| `conditional_without_conditions` | `conditional` 没有非空 `conditions` |
| `witnesses_required` | `fail` 回执未提供 `--witnesses` 批准名单 |
| `second_reviewer_same_family` | 二席与被审方同族 |
| `ledger_unreadable` / `ledger_unwritable` | 重放台账损坏或不可写（**fail-closed，不静默重建**） |
| `reviewed_not_covered` | 派工单里的文件没出现在 `reviewed` |
| `roster_required` | 没传 `--roster`（名册缺省会让 `run.cli` 变成随便填的字符串） |
| `receipt_not_from_raw:extra_key` | raw 里多出回执没有的键（如被审方删掉 `second_reviewer` 想静默跳过异族检查） |
| `receipt_not_from_raw:run_extra_key` | raw 的 `run` 里多出回执 `run` 没有的键（反向对称的另一半） |
| `sampling_dodged:extra` | `reviewed` 多出 `--files` 之外、且未列入 `--allow-extra` 的文件 |

## 8 参考实现（本仓自带，209 行，零依赖）

```bash
node scripts/verify_receipt.mjs --receipt r.json --files a.mjs,b.md --canary C-4f81 \
     --scope full-text --roster roster.json --require-external \
     --witnesses witnesses.json --ledger .receipt-ledger.json [--allow-extra 文件]
# 退出码 0：PASS {"verdict":"pass","bucket":1,"reviewer":"...","files":2}
# 退出码 4：NO-LAUNCH {...}   格式合规但结论是 fail / conditional（**不得当放行用**）
# 退出码 3：FAIL <code> :: <detail>
# 退出码 2：用法错误
```

负例集（**24 条，全过才算契约可执行**）：`node tests/run_tests.mjs` → `ALL PASS 24/24`。

**调用方一律用 `rc === 0` 判放行**：`rc === 4` 转人工处置，不重试、不当作"验证器故障"。
`--roster` 必传（缺即 `roster_required`）；确需顺带复核清单外文件时用 `--allow-extra` 逐个列出，未列出的仍判 `sampling_dodged`。

**信任基准只有 `--files`**：不再从被审方自报的 `reviewed` 派生（否则多报一条即可重掷抽样桶、换掉重放键）。

## 9 最小实现（若你要自己写，≈120 行）

1. 读回执 → 查七必填类型；
2. `reviewed` 逐条：路径存在 + sha256 实算比对；
3. 读 `raw_path`：含 canary、含同字段 JSON、`raw_sha256` 对上；
4. `task_id::canary` 查重；
5. 异构：`reviewer_kind` + 异族 + `reviewer≠executor`；
6. 抽样：算 bucket，0 则要二席；
7. 只放行 `verdict==="pass"`，其余退出码非 0。
