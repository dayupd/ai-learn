# pandas：DataFrame、选择与数据检查

pandas 用带行列标签的表格组织数据。真正掌握 DataFrame 的标准是能读懂数据形状和类型、准确选择目标行列，并在不产生意外副本问题的情况下修改。

## 本章目标

1. 创建和读取 DataFrame，使用 `head`、`info`、`describe` 检查。
2. 区分按标签的 `loc` 与按整数位置的 `iloc`。
3. 使用布尔筛选、排序和 `assign` 构造分析结果。
4. 理解列类型、索引和缺失值。
5. 避免链式赋值和 SettingWithCopy 带来的修改失败。

## 1. DataFrame 与 Series

```python
import pandas as pd

sales = pd.DataFrame({
    "date": ["2026-12-01", "2026-12-01", "2026-12-02"],
    "store": ["北京", "上海", "北京"],
    "amount": [1200, 1800, 900],
})
```

每一列是带索引的 Series，整张表是 DataFrame。列可以有不同的数据类型。

读取 CSV：

```python
sales = pd.read_csv("sales.csv")
```

先检查，不急着计算：

```python
print(sales.head())
print(sales.shape)
print(sales.info())
print(sales.describe(include="all"))
print(sales.isna().sum())
print(sales.duplicated().sum())
```

`head` 看样例，`info` 看类型和非空数量，`describe` 看分布，`isna().sum()` 看缺失，重复检查则防止重复汇总。

## 2. 选择列与行

```python
amounts = sales["amount"]             # Series
subset = sales[["date", "amount"]]   # DataFrame
```

双方括号用于保留 DataFrame 形状。选择后调用 `.shape` 验证。

按标签：

```python
sales.loc[0, "amount"]
sales.loc[0:2, ["store", "amount"]]
```

按整数位置：

```python
sales.iloc[0, 2]
sales.iloc[0:2, 0:2]
```

`loc` 切片通常包含末端标签，`iloc` 切片遵循 Python 位置切片不包含终点。不要只背这一点，优先打印索引并明确你要标签还是位置。

## 3. 布尔筛选

```python
high_value = sales[sales["amount"] >= 1000]
beijing = sales[sales["store"] == "北京"]
combined = sales[
    (sales["amount"] >= 1000) & (sales["store"] == "北京")
]
```

多个条件分别加括号，使用 `&`、`|`、`~`。筛选后索引可能不连续，这是正常的；需要新整数索引时：

```python
combined = combined.reset_index(drop=True)
```

是否重置取决于后续逻辑，不要为了整齐丢掉有业务意义的索引。

## 4. 排序与新增列

```python
ordered = sales.sort_values("amount", ascending=False)

sales = sales.assign(
    amount_with_tax=sales["amount"] * 1.06,
    is_high=sales["amount"] >= 1000,
)
```

`assign` 返回新 DataFrame，需要保存返回值。直接赋值也可以：

```python
sales["amount_with_tax"] = sales["amount"] * 1.06
```

不要在循环中逐单元格计算简单列运算，优先整列向量化。

## 5. 类型转换

```python
sales["date"] = pd.to_datetime(sales["date"], errors="raise")
sales["amount"] = pd.to_numeric(sales["amount"], errors="raise")
```

`errors="raise"` 让脏数据尽早暴露。使用 `errors="coerce"` 会把无法转换的内容变成 `NaT` 或 `NaN`，便于统计坏数据，但必须随后检查：

```python
converted = pd.to_numeric(sales["amount"], errors="coerce")
bad_count = converted.isna().sum() - sales["amount"].isna().sum()
```

不能转换后完全不检查，否则脏数据会悄悄消失。

## 6. 链式赋值陷阱

不推荐：

```python
sales[sales["store"] == "北京"]["amount"] = 0
```

这里可能先在筛选副本上修改，原表不一定改变。

正确做法：

```python
sales.loc[sales["store"] == "北京", "amount"] = 0
```

看到 `SettingWithCopyWarning` 时，不要直接关闭警告。检查是否该用 `loc`，或对筛选结果明确 `.copy()` 后独立处理。

## 7. 动手任务：销售数据体检

对销售 CSV 编写检查脚本：

1. 输出行列数、列名、类型和前 5 行。
2. 统计每列缺失、完全重复行和各门店记录数。
3. 转换日期和金额，任何非法值都给出明确报告。
4. 筛选指定日期范围内的记录，使用日期比较而不是字符串模糊匹配。
5. 新增 `is_high` 列，并只修改满足条件的行，必须使用 `loc`。
6. 按金额降序输出前 10 条，保留原表顺序不变。
7. 写出三项数据质量问题及处理建议，不只输出表格。

## 本章掌握检查

- 我计算前先检查形状、类型、缺失和重复。
- 我能区分单列 Series、多列 DataFrame、`loc` 和 `iloc`。
- 我能组合布尔条件并理解筛选后的索引。
- 我转换脏数据后会检查失败数量。
- 我不用链式赋值，也不通过关闭警告掩盖副本问题。

## 下一章预告

下一章系统处理真实脏数据：缺失、重复、异常值、文本规范、单位统一和可重复清洗流程。
