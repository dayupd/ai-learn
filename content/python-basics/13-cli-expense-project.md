# 公共综合项目：命令行记账本

这一章把前十二章组合成完整项目。目标不是复制一份能运行的代码，而是经历一次规范开发：明确需求、设计模型、实现纯逻辑、接入存储和 CLI、编写测试、完成干净环境验收。

## 1. 功能范围

必须完成：

1. 新增支出：日期、分类、金额、备注。
2. 列出全部支出。
3. 按分类筛选。
4. 统计总支出和各分类合计。
5. 按稳定编号删除记录。
6. JSON 文件持久化。
7. 非法输入、文件不存在和文件损坏有明确行为。
8. 核心逻辑具有自动测试。

本版暂不做：多用户、网络同步、图形界面和复杂会计。限制范围能保证核心闭环真正完成。

## 2. 项目结构

```text
expense_tracker_project/
├── pyproject.toml
├── README.md
├── src/
│   └── expense_tracker/
│       ├── __init__.py
│       ├── __main__.py
│       ├── cli.py
│       ├── models.py
│       ├── services.py
│       └── storage.py
└── tests/
    ├── test_models.py
    ├── test_services.py
    └── test_storage.py
```

依赖方向保持单向：CLI 调用业务和存储；业务使用模型；存储负责模型与 JSON 的转换。模型不导入 CLI，业务不直接 `input`。

## 3. 数据模型

金额使用整数分，日期使用 `date`，记录使用不可变 dataclass：

```python
from dataclasses import dataclass
from datetime import date


@dataclass(frozen=True)
class Expense:
    id: int
    occurred_on: date
    category: str
    amount_cents: int
    note: str = ""

    def __post_init__(self):
        if self.id <= 0:
            raise ValueError("id 必须大于 0")
        if not self.category.strip():
            raise ValueError("分类不能为空")
        if self.amount_cents <= 0:
            raise ValueError("支出金额必须大于 0")
```

`frozen=True` 防止字段被无意修改；需要修改记录时创建新对象替换，而不是改变列表中某个字段。

金额输入解析：

```python
from decimal import Decimal, InvalidOperation


def parse_amount_cents(text: str) -> int:
    try:
        amount = Decimal(text)
    except InvalidOperation as error:
        raise ValueError("金额格式不正确") from error

    if not amount.is_finite():
        raise ValueError("金额必须是有限数字")

    cents = amount * 100
    if cents != cents.to_integral_value():
        raise ValueError("金额最多保留两位小数")
    if cents <= 0:
        raise ValueError("金额必须大于 0")
    return int(cents)
```

这里从字符串创建 `Decimal`，避免先把输入转成二进制浮点。仍应限制极大金额和异常值，例如根据业务设置上限，并拒绝非有限数值。

## 4. 业务逻辑独立实现

```python
from collections import Counter
from datetime import date

from .models import Expense


def next_id(expenses: list[Expense]) -> int:
    return max((item.id for item in expenses), default=0) + 1


def add_expense(
    expenses: list[Expense],
    *,
    occurred_on: date,
    category: str,
    amount_cents: int,
    note: str = "",
) -> Expense:
    item = Expense(
        id=next_id(expenses),
        occurred_on=occurred_on,
        category=category.strip(),
        amount_cents=amount_cents,
        note=note.strip(),
    )
    expenses.append(item)
    return item


def delete_expense(expenses: list[Expense], item_id: int) -> bool:
    for index, item in enumerate(expenses):
        if item.id == item_id:
            del expenses[index]
            return True
    return False


def total_cents(expenses: list[Expense]) -> int:
    return sum(item.amount_cents for item in expenses)


def category_totals(expenses: list[Expense]) -> dict[str, int]:
    totals = Counter()
    for item in expenses:
        totals[item.category] += item.amount_cents
    return dict(sorted(totals.items()))
```

这些函数不读终端、不直接打开文件，因此测试只需准备列表并检查结果。

`next_id` 根据当前最大编号加一。若未来支持多进程同时写入，必须引入更强的事务和唯一性机制；当前单机单进程版本明确不处理并发写。

## 5. JSON 存储与格式校验

推荐格式：

```json
{
  "version": 1,
  "records": [
    {
      "id": 1,
      "date": "2026-12-02",
      "category": "餐饮",
      "amount_cents": 1250,
      "note": "午餐"
    }
  ]
}
```

`version` 让以后升级格式时有迁移依据。不要只把 dataclass 内部字段随意倾倒出来而不定义格式。

加载步骤：

1. 文件不存在：返回空列表。
2. 文件存在但不是合法 UTF-8 JSON：抛出带上下文的 `ValueError`，不覆盖原文件。
3. 顶层必须是对象，`version` 必须支持，`records` 必须是列表。
4. 每条记录逐字段校验，日期用 `date.fromisoformat`，金额和编号通过模型校验。
5. 检查编号不重复；发现损坏就停止加载并报告位置。

保存步骤：

1. 将模型显式转换成字典，日期调用 `isoformat()`。
2. 使用 `json.dumps(..., ensure_ascii=False, indent=2)`。
3. 写入同目录临时文件。
4. 成功后用 `Path.replace` 替换正式文件。
5. 写入失败时报告，不假装成功。

重要限制：临时文件替换降低半份文件风险，不等于自动备份。重要账本仍应保留备份。

## 6. CLI 设计

推荐子命令：

```bash
expense-tracker --data expenses.json add --date 2026-12-02 --category 餐饮 --amount 12.50 --note 午餐
expense-tracker --data expenses.json list --category 餐饮
expense-tracker --data expenses.json summary
expense-tracker --data expenses.json delete --id 1
```

`cli.py` 的职责：

1. 用 `argparse` 建立参数和子命令。
2. 解析日期和金额，调用业务函数。
3. 只有会修改数据的命令在成功后保存。
4. 格式化输出金额和记录。
5. 在入口捕获预期业务异常，输出可理解提示并返回非零退出码。
6. 未预期异常保留足够诊断信息，不要一律吞成“未知错误”。

`list` 和 `summary` 不应重写数据文件；查询操作保持无副作用。

## 7. 必写测试

### 模型与金额

- `0.10`、`12.50` 正确转换为分。
- `0.001`、负数、零、非数字被拒绝。
- 空分类和非法日期被拒绝。

### 业务

- 空账本总支出为 0。
- 新增两个记录，编号递增且内容正确。
- 分类合计正确，分类顺序稳定。
- 删除存在编号返回 `True`，列表只减少目标记录。
- 删除不存在编号返回 `False`，原列表不变。

### 存储

使用 `tmp_path`：

- 保存后加载得到相同记录。
- 文件不存在返回空列表。
- 非法 JSON、错误版本、重复编号和非法字段都被拒绝。
- 加载失败后原文件内容保持不变。
- 中文备注和分类完整往返。

### CLI

至少手工或自动验收一次：新增 → 列表 → 汇总 → 删除 → 重启进程后再次列表，并检查成功和失败的退出码。

## 8. 推荐开发顺序

1. 写模型、金额解析和第一批测试。
2. 写业务函数和第二批测试。
3. 写 JSON 存储及往返、损坏文件测试。
4. 实现 `add` 和 `list` 两个最小命令。
5. 加 `summary`、`delete` 和筛选。
6. 配置 `pyproject.toml`、命令入口和 README。
7. 在新虚拟环境安装，执行完整验收。

不要先把所有命令写完再第一次运行；每一步都应留下可验证结果。

## 9. 最终验收清单

- 我能解释为什么金额使用整数分，ID 与列表下标无关。
- 我的业务测试不依赖终端，也不读取真实账本。
- 我的加载器能识别格式损坏，而不是把数据静默变空。
- 我的查询命令不会重写数据文件。
- 我的错误提示包含恢复信息，失败返回非零退出码。
- 我能在干净环境按 README 安装、测试并完成一次真实操作。
- 我能明确说出本项目不支持并发写、多用户和网络同步。

完成这些，才算真正掌握公共主干，而不是只看完十三章。

## 课程前三阶段完成后的下一步

你已经具备独立开发小型 Python 工具的基础。接下来只选择一个方向深入：数据分析、Web 后端、自动化与爬虫，或 AI / 机器学习。选择应基于目标，而不是同时追逐所有框架。
