# multi-model-orchestration

把「**谁写、谁审、怎么证明真的审过了**」变成可机检流程的一套方法 + 两个零依赖脚本。
供应商无关：正文用角色（`CODE_PRIMARY` / `AUDIT_STRICT` / `DRAFT`…）指代席位，**具体模型与通道由你自己在 `providers.yaml` 里配**——本包不写任何模型 id，也不假设你用的是哪家。

> ## 许可（请先读这一段）
> **CC BY-NC-SA 4.0 · 非 OSI 开源 · 禁止商业使用本作品。**
> 这是 **source-available**（源码公开可读、可改、需署名、须以同协议分享），不是 OSI 定义的 open source。
> **边界**：用这套方法去派活、消耗你自己的模型订阅额度，不构成"对本作品的商业使用"；
> **把本作品或其改写版用于收费产品/付费服务/企业内部营利性交付，需要另行授权。**

## 它解决什么问题

你手上有 2–4 家本地 agent CLI（各自订阅、各自额度），想让它们互相干活并互相检查。裸用会稳定踩三件事：

1. **假绿**：CLI 返回码全是 `0`，模型报错、沙箱拦截、空输出、被截断都长得像成功；
2. **自审**：写的人自己说"审过了"，等于没有审；
3. **套娃**：一线模型又派活给下一层，出问题时没人能定位是哪一层骗了人。

答案分别是：**canary 校验**（`dispatch_cn.mjs`）、**写验分离 + 可执行回执**（`verify_receipt.mjs`）、**单层派活 + 熔断**（方法约束）。

## 两个脚本的分工（别搞混）

| 脚本 | 管什么 | **不管**什么 |
| :--- | :--- | :--- |
| `scripts/dispatch_cn.mjs` | 传输层：压单行、超时杀树、`NO_PROXY`、解析三家输出、**假绿判定**、`--selftest` 14 例 | **不校验回执字段** |
| `scripts/verify_receipt.mjs` | 回执层：七必填、指纹覆盖、raw 全键同值、异族、抽样、重放、`next_plan`；**信任基准只取 `--files`** | 不派生、不重试、不猜 |

## 四层拓扑

```mermaid
flowchart TB
  subgraph L4["L4 顶层：方向层 / 契约层"]
    G["方向层<br/>定方向 · 拆模块 · 派活"]
    C["契约层（只读）<br/>红道契约 · ≤50 行终审"]
  end
  subgraph L3["L3 主台（你）"]
    D["组织探查 · 转呈 · 单写入账"]
  end
  subgraph L2["L2 异构审计席（只读）"]
    A["AUDIT_STRICT / KNOWLEDGE / NUMERIC"]
  end
  R{{"回执 JSON<br/>7 必填 + sha256"}}
  N{{"next_plan<br/>5 键 · witness_argv"}}
  subgraph L1["L1 一线施工（消耗充裕/临期额度）"]
    F["CODE_PRIMARY / WEBDEV / MATH<br/>探查 · 写码 · 机械证人 · 自修 ≤2 轮"]
  end
  G -->|定方向 / 派活| D
  D -.->|熔断升级| G
  G -->|定靶 / 协同| C
  D -.->|红道 ≤50 行包| C
  D -->|① 送审 diff + 证人| A
  A -.->|pass| R
  R -->|② 入账| D
  D -->|③ 派工单（单层）| F
  F -->|④ 初案 + 证人| A
  A -.->|fail| N
  N -.->|回炉| F
```

`回执` 与 `next_plan` 是**产物**，不是流程节点——必须落盘、可校验、带指纹，否则"审过了"只是一句话。

![四层拓扑](assets/architecture_4layer.png)

*图 1 · 四层拓扑（由 `assets/architecture_4layer.figspec.json` 确定性渲染，改图请改 spec 再重渲）。*

## 机制：一次派活怎么被机检

![回执闭环](assets/mechanism_flow.png)

*图 2 · 回执闭环：派活方给基准 → 施工席干活并留证人 → 审计席出回执 + raw → `verify_receipt.mjs` 按 `rc` 分流（`0` 入账 / `3`、`4` 回炉）。图里没有"模型名"，因为席位是你自己配的。*

完整说明见 [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md)。

## 三条硬规则（其余都是细节）

| 规则 | 判据 | 反例 |
| :--- | :--- | :--- |
| 单层派活 | 一线只写指定目录，**禁止再向下派** | 一线再派一线，出错时无法归因 |
| 写验分离 | `reviewer` ≠ `executor`，且异族 | 同一模型开第二个会话自审 |
| 回执即契约 | 7 必填 + `run{task_id,cli,raw_sha256}` + `raw_path` + canary | 回执里写"我检查过了，没问题" |

## 快速开始（四条命令，都带期望输出）

```bash
# 1. 通道与名册（providers.yaml 已 gitignore）
cp providers.example.yaml providers.yaml

# 2. 传输层自测：假绿/截断/超时/空/反问/解析失败 共 14 例
node scripts/dispatch_cn.mjs --selftest
# 期望：PASS codearts_default_auto … ALL PASS 14/14

# 3. 回执层自测：24 条负例
node tests/run_tests.mjs
# 期望：PASS pass_baseline … ALL PASS 24/24

# 4. 派一次只读审（canary 由你生成并登记，模型只负责回显）
node scripts/dispatch_cn.mjs --cli <channel> --model <MODEL_ID> \
  --prompt-file task.txt --cwd . --readonly --canary C-4f81 --raw-out raw.txt
node scripts/verify_receipt.mjs --receipt r.json --files <被审文件> \
  --canary C-4f81 --scope full-text --roster roster.json --require-external
# 期望：PASS {"verdict":"pass","bucket":1,...}   （只认 rc===0，别的都不算放行）
# 退出码 4 = 格式合规但结论不是 pass：转人工，不重试、不当放行
```

## 目录

```
SKILL.md                     方法正文（§0 角色表为唯一枚举源 → §11 主台闭环）
providers.example.yaml       通道/额度/名册模板（复制为 providers.yaml）
scripts/dispatch_cn.mjs      传递层：统一无头派活 + 假绿判定 + 14 例自测
scripts/verify_receipt.mjs   回执层：最小参考校验器（209 行，零依赖）
tests/run_tests.mjs          校验器负例集（24 例）
docs/ARCHITECTURE.md         四层拓扑与每层"只做什么"
docs/RECEIPT_SPEC.md         回执字段契约（含 4 个必须钉死的定义）
docs/CAVEATS.md              35 条真实坑与实测证据
docs/AUDIT.md                发布前 4 轮外部异构审计记录（含末轮实跑输出）
assets/architecture_4layer.* 图 1 四层拓扑（figspec → svg/png，可 diff）
assets/mechanism_flow.*     图 2 回执闭环机制图（同上，改图先改 spec）
```

## 明确不含（以及为什么）

- **不含生产级门禁**：`verify_receipt.mjs` 是**参考实现**，用来证明契约可执行，不是加固过的准入系统（无并发锁、无审计日志、无权限模型）。
- **不含真实模型名册、额度、账号信息**：`providers.example.yaml` 只有 `<MODEL_ID_*>` 占位符。
- **不含宿主工作流**（任务卡、写前闸、授权链）：强绑定某个宿主的规则文件，搬出去只会误导。
- **不含通用 CLI 适配层**：`dispatch_cn.mjs` 的 `CLIS` 表按通道名分派输出解析器（示例三条：`codearts` / `qoder` / `codebuddy`）。换通道要在 `CLIS` 里加一条解析规则——这是代码，不是配置项；`providers.yaml` 只管模型与额度。
- 平台行为会随版本漂移；每条坑都带实测日期，请以你本机 `--selftest` 与实测为准。

## 许可与引用

内容与代码均按 [CC BY-NC-SA 4.0](https://creativecommons.org/licenses/by-nc-sa/4.0/) 发布，**禁止商业使用**。
二次发布须保留署名、以同协议分享，并注明改动。
