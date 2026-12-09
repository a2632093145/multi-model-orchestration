---
name: multi-model-orchestration
description: >-
  MUST load BEFORE writing >30 lines of non-ledger code, scripts, tests,
  refactors, or long docs, or doing CLI-wrapping / cross-model review.
  Vendor-neutral routing across two or more local agent CLI channels by
  capability x live quota (green / yellow / red tracks, contract-first final
  review, prefer expiring quota), with writer/verifier separation and
  machine-checkable review receipts. Trigger on 多agent协作 / 多模型协同 / 派活 /
  异构复核 (routing only; never substitute built-in subagents for external
  CLIs or heterogeneous review).
---

# 多模型动态派活与内部异构审计（供应商无关版）

> 本仓只发布**方法**，不发布模型名册。正文一律用**角色**（`CODE_PRIMARY`、`DRAFT`、`AUDIT_STRICT`…）指代模型；
> 角色 → 具体模型 ID 的映射放在你私有的 `providers.yaml`（模板见 `providers.example.yaml`，该文件已被 `.gitignore`）。

## 0 角色表（本方法唯一需要背下来的东西）

| 角色 | 承担什么 | 选中判据 | 硬约束 |
| :--- | :--- | :--- | :--- |
| `CODE_PRIMARY` | 仓库级编码主力：修 Bug、脚本、重构 | 仓库级基准分；能稳跑多步 | 只在编码通道；冷门知识弱 |
| `CODE_SECOND` | 同代编码（无后缀精简版） | 备用通道 | 重活仍走 `CODE_PRIMARY` |
| `DRAFT` | 出稿席：方案稿、长程重构草案 | 长文质量；可承受高延迟 | **只出稿不审**；不作常规只读审席 |
| `AUDIT_STRICT` | 只读异构审计、规则合规 | 边界敏感度 | **必须与作者异族** |
| `AUDIT_CHEAP` | 低成本多视角二审 | 视角多样 | **禁作关键终审** |
| `WEBDEV` | 前端 / 可视化专项 | WebDev 类基准 | 底层排错弱 |
| `KNOWLEDGE` | 知识密集综合 / 多模态 | 综合问答基准 | 纯代码迭代性价比低 |
| `NUMERIC` | 科研数值 / 统计建模 | 科学计算基准 | 输出极长 |
| `MATH` | 数学推导、多步逻辑 | 推理基准 | 日常工程一般 |

**为什么不用真名**：模型名单每季度漂移，写死名字等于给自己埋一个会过期的真源。角色稳定，名单可换。

**唯一源声明**：§0 是本文件全部角色枚举的**唯一定义处**；§2 能力表、§4 分级、§5 治理矩阵/场景速查、§11 闭环一律只引用本节常量名，不另起别名。新增角色必须先改 §0。

## 1 派活前：最小元资产注入（禁全仓灌入）

| 任务类型 | 先定点只读 | 注入的最小载荷 |
| :--- | :--- | :--- |
| 写/改分析或工程脚本 | 你的写码红线清单 | 相关红线 + `witness` 命令 + 负例要求 |
| 科研方法 / 统计 / 写作 | 方法库对应专题 | 已核口径 + 必要锚点（只读） |
| 检索 / 开题避坑 | 陷阱库查阅入口 | 命中症状、成因、禁忌动作 |
| 交付硬验收 | 你的审计脚本集 | 客观证人命令，不轻信模型口头自检 |

**单写者红线**：外部 CLI 严禁直接改生产台账与运行态；产出落指定工作目录，入账由主台统一登记。

## 2 角色能力维度（不按名字臆断）

| 角色 | 强项 | 通道与禁派 |
| :--- | :--- | :--- |
| `CODE_PRIMARY` | 仓库级编码、修 Bug、脚本 | 编码通道；冷门学术知识弱 |
| `CODE_SECOND` | 同代编码能力，走备用通道 | 重活仍派 `CODE_PRIMARY` |
| `DRAFT` | 方案稿、长程草案；延迟高（单句约 30s） | 不作常规只读审席；仅可任单步证据席 |
| `AUDIT_STRICT` | 安全/边界审计、规则合规、异构互审 | 与作者同族即失效 |
| `AUDIT_CHEAP` | 低成本多视角二审 | 禁作关键终审 |
| `WEBDEV` | 前端 WebDev、复杂指令 | 底层排错弱 |
| `KNOWLEDGE` | 知识密集综合、多模态 | 纯代码迭代性价比低 |
| `NUMERIC` | 科研数值/统计建模 | 输出极长 |
| `MATH` | 数学推导、多步逻辑 | 日常工程一般 |

> 具体模型 ID 与额度写 `providers.yaml`；派活前核对 `expires_at`，过期按 `post_expiry_tier` 降级，不写死任何平台永久优先。

## 3 动态路由：能力 × 额度，三步决策

1. **读额度态**：读 `providers.yaml`；当前日期晚于某通道 `expires_at` 即按 `post_expiry_tier` 评估，必要时跑 `quota_check_cmd`。
2. **先定角色，再选通道**：按 §0/§2 锁角色；同角色多通道时选 `quota_tier` 最高者；专项角色只要未 `exhausted` 就按专长直派。
3. **显式降级披露**：最优通道不可用时，回执里写「原定角色 → 降级角色 + 原因」。

## 4 分级管理 + 内部异构审计（Verifier ≠ Actuator）

- **Tier 1 绿道（常规/可逆，~70%）**：派活方定 5 行靶子（含必过证人）→ 一线探查、出初级方案并施工跑机械证人 → 纯只读分析，或**实际写改 ≤30 行且可逆**的改动（含文档/脚本），以机械证人为收口依据；**>30 行（含文档，无豁免）或不可逆，收口前须加 1 次 `AUDIT_STRICT` 只读异审**（diff + 证人输出，禁翻会话）。核心底座、规则文件、生产台账、凭据、对外发布不属本道，一律归 Tier 3。
- **Tier 2 黄道（多模块/有暗坑，~25%）**：**探针前置**（环境/接口不明先跑最小探针撞坑，不做事前纸面互审）→ 小循环自治施工（连败 ≥2 熔断）→ `AUDIT_STRICT` 只读异审（只看 diff + 证人输出 + 3 行踩坑备注，禁翻全量会话）；科研数值类由 `NUMERIC` 写 → `CODE_PRIMARY` 负例反证 → `AUDIT_STRICT` 终核。
- **Tier 3 红道（高后果/核心底座/架构大改，~5%）**：**指挥层双核定靶**——先听下层一线初案（及适用的中级方案），方向层定大方向/模块切分与红线（**大标题**）→ 契约层（只读）下钻细化（**小标题**：接口契约、边缘失效模式与可机判负例）→ 统一派发施工（核心规则/台账归主台单写，其余代码归一线）→ **前置滤网**：机械证人 + `AUDIT_STRICT` 只读初审洗净低级缺口 → 最后压 **≤50 行审查包**交契约层对照终审。

**防官僚与额度铁律**：非台账写码、测试、重构、长文档及脏活探针默认派给 `CODE_PRIMARY`（或专项角色）消耗充裕积分；单次外包限 1 个明确交付（预计 ≤90s，禁打包塞爆长任务），派工单必带机械证人命令与「最多自修 2 轮，2 轮仍红交 3 行根因停下」；执行器明确不可用时可立即改派；严禁层层传话审批。

**复核回执壳（7 必填 + 严审机械门）**：必填 `reviewer / executor / verdict / blockers / scope / canary / reviewed`（`conditional` 另加 `conditions`；`reviewed` 为 `{ "<被审文件绝对路径>": "<sha256>" }`）；回执另带 `run`（`task_id`、`cli` 在名册、`raw_sha256`）与顶层 `raw_path`。严审模式另要求：`reviewer_kind=external` 且与 `author`/执行者异族（禁 `builtin`/`subagent`）；`verdict=fail` 必带审计方出具的 5 键 `next_plan`（`root_cause / changes(1-3) / witness_argv / regression_scope / out_of_scope`，且 `witness_argv` 命中批准名单），缺或非法时记 `fail_without_next_plan`，升级方案不收，原 `fail` 仍计入失败轮次。

**同模型第二会话的定位**：同一模型在同一子目标上开第二个会话，可作**独立上下文复核席**（抓漏、复算、交叉检查）——这不违反单层派活（禁的是一线再往下派 CLI 的套娃链），但它 `reviewer_kind` 仍是同族，**不满足 `--require-external`**，不得用于放行。

## 5 四级治理矩阵 + 场景速查

**自上而下两层派活、自下而上三级方案阶梯**：上层（方向层 / 契约层）可派活给主台或直派一线；主台单层派活给一线（禁套娃）。方案按能力分层提纯：**初级方案**（一线及主台同级模型起草）→ **中级方案**（由派活方转呈 `AUDIT_STRICT` / `KNOWLEDGE` / `NUMERIC` 审计初案或 `fail` 后产出，`DRAFT` 可出独立方案稿供审）→ **高级方案与终审**（方向层定方向 + 契约层红道契约与终审）。

**主台自消化优先与上报硬门槛**：主台遇难题、拿不准方案或一线碰壁时，**第一动作是在小循环内交外部强模型审计并出中级方案 / `next_plan` 回炉自消化，禁遇难直报顶层**。仅命中以下 3 项之一才允许上报：① 命中 Tier 3 红道硬边界；② 需改方向或跨仓破局；③ 强模型出中级方案回炉后同一子目标仍连败 2 轮熔断。

| 级 | 谁 | 只做什么 |
| :--- | :--- | :--- |
| 顶层领导 | 方向层 + 契约层 | 听下层探查与初案后拍板/改方向；方向层定大标题与派发，契约层（只读）定红道小标题契约 + ≤50 行终审 |
| 中级领导 | 主台 | 自下而上日常入口：组织探查、起草初级方案、转呈强模型出中级方案、跑机检与单写入账 |
| 下级出稿 | `DRAFT` / `NUMERIC` | 方案稿、长程重构草案、数值模型（只出稿不审） |
| 下级审计 | `AUDIT_STRICT` / `KNOWLEDGE` | 只读异构审计、专项复核 |
| 探查/施工主力 | `CODE_PRIMARY` / 专项角色 | 一线探查、写码、单测与小循环自修 |

| 场景 | 主力 | 复核 / 证人 |
| :--- | :--- | :--- |
| 改仓修 Bug | `CODE_PRIMARY` | 单测 + 机械证人 |
| 安全/边界审 | `AUDIT_STRICT`（只读） | 写验分离 + 回执门 |
| 前端/可视化 | `WEBDEV` | `AUDIT_STRICT` 静态审 |
| 科研数值 | `NUMERIC` | `CODE_PRIMARY` 负例 + `AUDIT_STRICT` 终核 |
| 长程重构 | `DRAFT`（出稿） | 终验归 `AUDIT_STRICT`；Tier 3 由契约层压包终审 |

无头统一入口（**所有通道参数以脚本为准**）：

```powershell
node scripts/dispatch_cn.mjs --cli <channel> --model <MODEL_ID> --prompt-file p.txt --cwd . --readonly --canary C-xxxx --raw-out raw.txt
```

单通道模板（以本机实测为准，换通道先读它自己的 `--help`）：
通道 A `run -m ... --auto --format json`（关 stdin、设 `NO_PROXY`）；通道 B `-p -o json --no-session-persistence -m ...`（只读加 `--permission-mode plan`）；通道 C `-p -y --output-format json --no-session-persistence --model ... "<单行 prompt>"`。

## 6 通道防坑（与厂商无关的六条）

1. **退出码全不可信**：模型错、沙箱拦、API 错都可能 `rc=0`，必须解析正文。
2. **假绿判定只能靠 canary**：正文含预埋 canary 才算 `ok`；没有 canary 一律记 `unverified`，不是 `ok`。
3. **`verdict: truncated` 可能是稳定误判**：以 `--raw-out` 原始全文为准，不得据此判假绿，也不得因此盲目重跑。
4. **`--readonly` 只注入提示词约束，不下放文件读权限**：模型读不到盘会瞎猜。要让它读盘必须走通道自身的执行开关（如 `--allow-shell`），且与只读互斥、cwd 必须在信任目录内。
5. **多行 prompt 会被 cmd 包装层截断到第一行**（实测 3286 字符只到达 58 字符）⇒ prompt 必须压成单行。
6. **超长内联默认拒发**（本实现阈值 7000 字符），要发必须显式放行——这是**故意的**，为了不让截断静默发生。

**先说自己配**：本文件不写任何具体模型 id 与通道账号——每个人手上的席位不同。角色槽位（§0）填进 `providers.yaml`，`providers.example.yaml` 只给占位符；下文 §7–§9 是三条**示例通道**的接线要点（`--cli` 值对应 `providers.yaml` 的 `clis`），换通道时按同样维度重新记一遍。

另：**CodeArts 目录须先信任**（`settings.json` 的 `security.trustedFolders`），未信任时所有子命令秒失败；**CodeArts 凭据只认 `AK/SK` 环境变量**，账号名不是 AK，用反会伪装成 503。

## 7 通道要点 · A（示例，按你自己的通道替换）

凭据只认 `CODEARTS_CLI_AK/SK`（账号名不是 AK）；`--auto` 在执行层仅拦 shell（无工具级文件只读白名单，`--readonly` 额外向 prompt 注入只读约束），要执行命令才 `--full-access`；模型 id 必须精确（带厂商前缀）；输出 NDJSON，取 `type=="text"` 的 `part.text`。

**受控 `--allow-shell`**：默认仍拦 shell；确需执行命令时显式加 `--allow-shell`（脚本内部切 `--full-access`）。只对该通道有效（别的通道传了即 `rc=2`），与 `--readonly` 互斥，且 cwd 必须落在信任目录真实路径边界内（`realpathSync`，防 junction/同前缀绕过）。**非必要不开**；开启时严禁触碰生产台账与凭据。

## 8 通道要点 · B（示例，按你自己的通道替换）

未知模型名**静默降级 auto**（`rc=0`），派活前 `--list-models` 对齐；`-p` 默认可执行 shell，只读用 `--permission-mode plan`；附件用 `--attachment`；输出单 JSON（`result/duration_ms/total_credits`）。

## 9 通道要点 · C（示例，按你自己的通道替换）

输出是 message 事件（数组或单对象），正文取 assistant 的 `output_text`；模型名错回 400 但 `rc=0`；headless 不加 `-y` 会挂起，`-y` 与 `--permission-mode plan` 并用做只读；无 `--attachment` 附件通道；但 plan 模式默认可读盘，提示词里给绝对路径它就能自读，故「落盘 + 绝对路径短指令」在这个通道上不依赖 `--allow-shell`。**严禁传 `--tools ""`**（Windows CMD 会吞空串并吃掉后续参数）。

## 10 交付对接

**分工先说清**：`scripts/dispatch_cn.mjs` 只管**传输层**（压单行、超时、假绿判定、canary 校验），**不校验回执字段**；回执校验由 `scripts/verify_receipt.mjs` 承担（零依赖最小实现，覆盖七必填/指纹覆盖/raw 同字段/异族/抽样/重放/next_plan）。字段契约见 `docs/RECEIPT_SPEC.md`，负例集见 `tests/run_tests.mjs`。

回执落盘后跑校验：

```powershell
node scripts/verify_receipt.mjs --receipt r.json --files <被审文件> --canary <C> --scope full-text --roster roster.json --witnesses witnesses.json --ledger .receipt-ledger.json
```

回执必须含 §4 的 7 必填 + `run`（内含 `task_id`、`cli`、`raw_sha256`）+ 顶层 `raw_path`；`raw_path` 指向原始输出且内含同字段 JSON，重复使用同一 `task_id::canary` 或同语义 `raw` 必须判 `receipt_replayed`。

**回执字段是机械契约，写人话必被拒**：`reviewer`／`executor`／`author`／`run.cli`／`second_reviewer` 必须**整串**命中你自己名册的别名表（写 `<平台名>-lead` 这类前缀名会报 `unknown_seat_family`，写通道名而非名册里的 `cli` 值会报 `run_cli_not_in_roster`）；`scope` 只认 `abstract-only|full-text|partial|all`；`raw` 内必须含 canary 和一份同字段 JSON（逐键比对，缺键即 `receipt_not_from_raw`）；`run.raw_sha256` 由调用方对 `raw` 实测后写入——被审方在只读模式下算不了哈希，会直接拒签。

## 11 主台施工约定

道别、异审时点与终审一律以 §4 为准，单写者红线以 §1 为准，机验回执契约以 §4 + §10 为准（7 必填 + `run` 含 `task_id`/`cli`/`raw_sha256` + 顶层 `raw_path` + 原始输出同字段 JSON + `reviewer != executor`）。本节不替代宿主自己的闸门。

**席位可用性分级（只答能否稳跑，能力选型见 §2）**：`AUDIT_STRICT` 稳定——多步核对加强制 JSON 回执都守；`DRAFT` **只稳在单步**——单条 `grep`／`sha256sum` 必对，但多步核对加输出契约会自发判 `fail` 且 `blockers` 为空，或推说「没有读取工具」；`AUDIT_CHEAP` 在只读模式下三次三种结果（读盘成功一次、超时无输出一次、报「所有只读工具被拒绝」一次）。可行组合：**`AUDIT_STRICT` 出回执 + `DRAFT` 跑单步 `grep` 当第二席证据**；`AUDIT_CHEAP` 只作内容旁证，且它算不了哈希，`reviewed` 填不出真指纹。

**双席抽样可本地预算，别盲花额度**：文件指纹 = `sha256(按绝对路径排序后各文件内容 sha256 以 '|' 拼接)`，抽样桶 = 该指纹前 8 个十六进制字符取模 5；等于 0 才强制第二席。**按内容而非路径**——同内容换目录结果不变。先本地算，落 0 再安排第二席。**改 `--files` 清单躲抽样属于规避规则，不做。**

**词义与路由红线**：触发词（「多 agent 协作 / 多模型协同 / 派活 / 异构复核」）只触发技能加载与执行路由，不改变现行分级、授权、抽样或放行规则；外部多模型施工走 `dispatch_cn.mjs`；**内置 `subagent` 不得顶替外部施工或计作异构复核**；必需的异构席不可用时，披露并标记待核，不得降级放行。

**自写交付强制外部异构审**：主台为写者且命中核心底座/规则文件/生产台账/凭据/对外发布，或实际写改 >30 行（含文档，无豁免）时，正式放行前须取得 1 次外部异构强模型只读审（`reviewer_kind=external` 且与 `author` 异族）。

**升级方案与熔断回路**：无论大小循环，严审 `fail` 均须由审计方给出 5 键 `next_plan`（含匹配批准名单的 `witness_argv`）；派活方复核后在同 `task_dir` 回炉施工。同一子目标按不同实跑轮次计连败；连败 2 轮熔断动作为「换人 + 强模型出中级方案/`next_plan`」，若已升维仍连败 2 轮则携压缩包上报顶层。

**主台闭环**：
1. **P1 提案**：写明目标、唯一交付物、拆分、证人命令、建议通道/角色与道别（绿/黄/红）。
2. **授权与 R1 前置**：凡命中红道，在取得有效授权前暂停一切写盘派发（只读探针不受影响）；绿道免 R1 事前互审；黄道先探针后施工、再由 `AUDIT_STRICT` 只读异审；红道施工前须过 R1 双回执定靶与契约，且凡命中抽样（`sampleBucket === 0`），R1 放行前均须核验 `second_reviewer` 与起草者、执行者、主审三者均不同。
3. **P2 派工单与单层派发**：授权与全部适用的 R1 均通过后，定稿 5 行靶子（目标/文件范围/红线/证人/超时），经 `dispatch_cn.mjs` 在隔离工作目录施工。
4. **施工与熔断**：只写指定工作目录，不碰生产台账与凭据；**禁止再向下派活**（单层派发）；连败 ≥2 熔断回主台。
5. **D1 完工复核与入账**：跑机械证人 + 对应完工异审（红道须压 ≤50 行审查包交契约层对照契约终审）+ 回执校验；确认写者≠验者后，由主台单写者统一入账。
