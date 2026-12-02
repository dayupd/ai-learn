# 数据清洗：缺失、重复、异常与规则

清洗不是“把不舒服的数据删掉”，而是根据业务规则把原始数据转成可分析数据，并记录每一步改变了多少行。未经记录的删除和填补，会让结果无法解释。

## 本章目标

1. 区分原始层、清洗层和分析结果，保留原始数据。
2. 处理缺失、完全重复和业务重复，避免盲目 `dropna`。
3. 统一文本、日期、分类和单位。
4. 区分统计异常与业务错误，不随意删除离群点。
5. 建立带数量报告的可重复清洗函数。

## 1. 先定义数据契约

拿到数据先写清：

- 每行代表什么：订单、订单明细还是日汇总？
- 主键或业务唯一键是什么？
- 哪些列必填，类型和合法范围是什么？
- 金额单位是元还是分，是否含税？
- 缺失表示未知、未发生，还是不适用？
- 重复记录是重复导入还是合法重复事件？

没有这些定义，清洗规则只能猜。

## 2. 保留原始层

```text
data/
├── raw/       # 原始文件，只读保留
├── interim/   # 中间产物
└── processed/ # 清洗后的可分析数据
```

原始文件不覆盖。清洗脚本读取 raw、输出 processed，并记录输入行数、剔除行数、各规则命中数。这样结果变化时能追踪原因。

## 3. 缺失值处理

```python
df.isna().sum()
df[df["amount"].isna()]
```

常见策略：

| 情况 | 可能策略 |
|---|---|
| 主键或关键金额缺失 | 拒绝该行或拒绝整批，记录原因 |
| 可选备注缺失 | 填为空字符串 |
| 数值未知 | 保留缺失，或在有依据时填补 |
| 时间序列缺失 | 明确是未采集还是零值，再插值或保留 |

不要盲目 `df.dropna()`：任何一列缺失都会删除整行，可能大量损失有效数据。

均值、中位数填补会改变分布；机器学习场景还必须在训练集内拟合填补规则，避免数据泄漏。

## 4. 重复数据

完全重复：

```python
df.duplicated().sum()
df = df.drop_duplicates()
```

业务重复应按唯一键判断：

```python
df[df.duplicated(subset=["order_id", "product_id"], keep=False)]
```

`keep=False` 显示所有重复组，便于判断来源。不要直接 `drop_duplicates(subset=...)` 后留下任意一条；先确定应按更新时间保留最新，还是整批重导。

## 5. 文本与分类规范

```python
df["store"] = df["store"].str.strip().str.upper()
df["category"] = df["category"].str.strip()
```

中文门店名不应随意 `upper`，这里用于说明标准字符串操作。真实分类可使用映射表：

```python
category_map = {
    "food": "餐饮",
    "foods": "餐饮",
    "meal": "餐饮",
}
df["category"] = df["category"].map(category_map).fillna("待确认")
```

把未识别值统一成“待确认”可能掩盖新分类。更稳妥的是保留原值、额外生成标准列，并输出未映射清单。

日期和单位：

```python
df["date"] = pd.to_datetime(df["date"], errors="coerce")
```

转换后必须比较转换前后缺失数，报告新增 `NaT`。单位统一需要明确换算规则，不能仅凭数值大小猜元或分。

## 6. 异常值不等于错误值

年龄 150 可能违反业务规则，销售额特别高可能是真实大客户。统计检测只提供线索：

```python
q1 = df["amount"].quantile(0.25)
q3 = df["amount"].quantile(0.75)
iqr = q3 - q1
outliers = df[df["amount"] > q3 + 1.5 * iqr]
```

离群点应审查业务背景，不要自动删除。分析时可同时提供“包含异常”和“排除已确认错误”的结果，说明影响。

## 7. 可重复清洗函数

```python
import pandas as pd


def clean_sales(raw: pd.DataFrame) -> pd.DataFrame:
    df = raw.copy()
    report = {"input_rows": len(df)}

    df = df.drop_duplicates().copy()
    report["after_exact_deduplication"] = len(df)

    df["store"] = df["store"].str.strip()
    df["amount"] = pd.to_numeric(df["amount"], errors="coerce")

    invalid = df["amount"].isna() | (df["amount"] < 0)
    report["invalid_amount_rows"] = int(invalid.sum())
    df = df.loc[~invalid].copy()

    print(report)
    return df
```

生产项目可把报告保存为 JSON，而不是只打印。每次清洗都复制输入并输出报告，能避免原 DataFrame 被意外修改。

## 8. 动手任务：建立销售清洗流水线

1. 保留原始文件，不直接修改。
2. 检查并报告缺失、完全重复、业务重复、非法日期和负金额。
3. 规范门店名称和分类，输出未映射值清单。
4. 分离“确认错误”和“待审查离群点”，不要直接删除所有离群点。
5. 保存清洗后的 CSV 和清洗报告 JSON。
6. 测试重复导入两次原始文件时结果是否符合去重规则。
7. 在报告中写清每条剔除规则及数量，确保总数能对账。

## 本章掌握检查

- 我能说清每行含义、唯一键、单位和缺失语义。
- 我保留原始数据，并记录清洗前后行数。
- 我不会盲目 `dropna` 或保留任意一条业务重复。
- 我会审查异常值，而不是自动删除。
- 我的清洗流程可重复执行、可追踪、可对账。

## 下一章预告

数据干净后，下一章学习分组聚合、表连接、行列转换和窗口式计算，把明细数据变成有业务意义的指标。
