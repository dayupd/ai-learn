# 文件批处理与 Excel 自动化

自动化最常带来的收益是减少重复操作，但最大风险也是“批量地犯同一个错误”。本章把安全和可恢复放在效率之前：先预览、再备份、限制范围、保留日志。

## 本章目标

1. 使用 `pathlib` 批量查找、读取、移动和重命名文件。
2. 使用 dry-run、冲突检查和备份避免批量误操作。
3. 使用 openpyxl 读写 `.xlsx`，理解公式与缓存值。
4. 处理大工作簿和不可信文件的基本风险。
5. 为文件任务编写可独立验证的测试。

## 1. 批量查找文件

```python
from pathlib import Path

source = Path("input")
for path in source.glob("*.xlsx"):
    if path.is_file():
        print(path.name, path.stat().st_size)
```

`glob` 不递归；`rglob` 会递归，处理前先确认是否会进入输出目录、备份目录或隐藏目录，避免把生成结果再次当输入。

路径操作使用 `path.name`、`stem`、`suffix`、`parent`。不要通过字符串切片猜扩展名。

## 2. 批量重命名必须先 dry-run

```python
def plan_renames(paths):
    plans = []
    for path in paths:
        target = path.with_name(path.stem.lower() + path.suffix.lower())
        plans.append((path, target))
    return plans
```

执行前检查：

- 源文件是否存在且是文件。
- 目标是否已存在。
- 两个源是否计划写入同一目标。
- 目标是否位于允许目录内。
- 是否涉及符号链接或特殊文件。

先打印计划并让用户确认，再执行。重要目录先备份，输出操作日志，失败时保留现场。

不要默认覆盖：

```python
if target.exists():
    raise FileExistsError(f"目标已存在：{target}")
path.rename(target)
```

批量操作应尽可能支持中断后继续，但不能靠文件名猜测上次是否成功，应记录已完成清单。

## 3. openpyxl 读写工作簿

```python
from openpyxl import load_workbook

workbook = load_workbook("sales.xlsx", read_only=True, data_only=True)
sheet = workbook.active

for row in sheet.iter_rows(values_only=True):
    print(row)

workbook.close()
```

- `read_only=True` 适合大文件流式读取。
- `data_only=True` 读取公式缓存结果，而不是公式文本。
- 使用完关闭工作簿。

创建：

```python
from openpyxl import Workbook

workbook = Workbook()
sheet = workbook.active
sheet.title = "汇总"
sheet.append(["分类", "金额（分）"])
sheet.append(["餐饮", 12500])
workbook.save("summary.xlsx")
```

金额等精确数据使用整数分。列名、表头和单位保持统一。

## 4. 公式与 Excel 的限制

openpyxl 不会计算公式。`data_only=True` 读取的是 Excel 上次计算并保存的缓存；如果缓存不存在或过期，可能得到 `None` 或旧结果。

需要重新计算公式时，应在受控环境使用 Excel/LibreOffice 等计算工具，或在 Python 中实现明确业务逻辑，不要假装 openpyxl 会重算。

宏、外部链接和嵌入对象也可能带来安全风险。不要打开或执行来源不明宏；处理不可信 Office Open XML 时，根据官方安全说明考虑 defusedxml 等防护，并限制资源消耗。

## 5. 输出与数据校验

处理前先检查：

- 必需工作表和表头是否存在。
- 每行字段数量、类型和必填值。
- 日期、数字、金额和分类是否合法。
- 空行、重复行和合计行是否会被误当明细。
- 输入文件是否正在被其他程序占用。

输出使用新文件或临时文件，不直接覆盖唯一原始文件。生成报告应包含输入文件名、修改时间、行数、处理时间和失败记录。

## 6. 动手任务：部门 Excel 汇总器

1. 扫描输入目录中的 `.xlsx`，排除临时文件 `~$*` 和输出目录。
2. 校验每个文件的表头、必填字段和金额类型。
3. 合并合法记录，重复业务键只按明确规则处理。
4. 将错误行写入独立“错误报告”，包含文件、工作表、行号和原因。
5. 输出汇总工作簿和清洗统计，不修改原始文件。
6. 提供 `--dry-run`，只显示将读取和生成的文件。
7. 使用临时目录测试空文件、重复表头、非法金额、公式缓存缺失和中文内容。

## 本章掌握检查

- 我批量操作前会 dry-run、检查冲突并保留原始文件。
- 我递归扫描时会排除输出和备份目录。
- 我理解 openpyxl 不计算公式，`data_only` 依赖缓存。
- 我会校验表头、行类型和业务唯一键。
- 我的错误报告能定位到文件、工作表和行号。

## 下一章预告

下一章使用 Requests 调用 HTTP API：Session、参数、认证、超时、状态码、JSON 校验、分页和流式下载。
