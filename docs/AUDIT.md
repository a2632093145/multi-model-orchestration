# 发布前异构审计记录

本包在发布前经过 **4 轮外部异构只读审计**（跨族席位，与被审方不同模型家族；只读、不给写权限、不读本地盘，全部材料内联）。
每轮都由派活方生成 canary 并登记，回执须回显 canary、附 raw 原文与 `raw_sha256`——这正是 [RECEIPT_SPEC](RECEIPT_SPEC.md) 描述的流程，本包自己的发布也走它。

| 轮次 | 结论 | blockers | 主要问题 | 处置 |
| :--- | :--- | :--- | :--- | :--- |
| 1 初审 | conditional | 3 | ① 无回执执行器，"机械契约"退化为纸面合规；② `reviewed`/canary/重放键三处定义缺失，单人可自产三件套；③ 仓库名 `-oss` 与非 OSI 许可冲突、商用边界未定义 | 补 `scripts/verify_receipt.mjs`；SPEC 增 §0 定义表与 §0.1 诚实披露；改目录名、README 首屏许可块 |
| 2 复审 | **fail** | 2 | `sampling_dodged` 只在文档零实现；抽样桶与重放键取自被审方自报的 `reviewed`，多报一条即可重掷；`verdict≠pass` 也 `exit 0`（校验器自造假绿） | 信任基准改为派活方 `--files`；`reviewed` 须与之**恰好相等**；raw 全键同值；退出码拆 0/4/3/2 |
| 3 终验 | conditional | 0 | `--roster` 为 opt-in 可跳过名册；raw↔回执键集不对称（删 `second_reviewer` 静默跳过异族检查）；恰好相等误伤"顺带复核" | `--roster` 必传；双向键集对称；新增 `--allow-extra` 白名单 |
| 4 收口 | conditional | 0 | 余 5 条 low：示例漏 `--roster`、四处陈旧计数、拒绝码表少一行、死代码、测试未由该席复跑 | 全部修完；末轮实跑输出即下节 |

**结论**：4 轮后无 blocker 级未关闭项；末轮审计席明确"修完这 5 条即可，无需再次外审"。
本包可发布。发布不等于"无懈可击"——见 [CAVEATS](CAVEATS.md) 与 RECEIPT_SPEC §0.1 的三条体系上限。

## 末轮实跑输出（交付时留档）

```text
$ node tests/run_tests.mjs
PASS pass_baseline             rc=0  PASS {"verdict":"pass","bucket":1,...}
...
PASS ledger_corrupt            rc=3  FAIL ledger_unreadable:...
ALL PASS 24/24

$ node scripts/dispatch_cn.mjs --selftest
ALL PASS 14/14

$ <本机交付门> --files <本包全部交付文件>
✅ 全绿（路径卫生 + 内部路径扫描，无本机绝对路径）
```

## 本包自己不附带的东西

外部审计的 raw 原文与回执**不随包发布**（含本机路径与席位信息，按"模型不暴露"的边界排除）。留存的是上表的结论、轮次与处置——可复核的是方法，不是别人的机房。
