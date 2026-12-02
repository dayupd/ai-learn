# 统计思维与 SQL 查询

工具只能计算数字，统计思维帮助你判断数字是否可靠。SQL 则让筛选、聚合和连接尽量在数据库中完成，避免把所有原始数据无意义地拉到内存。

## 本章目标

1. 根据分布选择均值、中位数、分位数和波动指标。
2. 理解抽样偏差、样本量和业务波动。
3. 编写 `SELECT`、`WHERE`、`GROUP BY`、`HAVING`、`JOIN` 查询。
4. 使用参数化查询防止 SQL 注入。
5. 在 SQL 与 pandas 之间合理分工，并核对两边结果。

## 1. 集中趋势与波动

```python
mean = df["amount"].mean()
median = df["amount"].median()
quantiles = df["amount"].quantile([0.25, 0.75])
std = df["amount"].std()
```

- 均值利用所有数值，但容易受极端值影响。
- 中位数表示排序后中间位置，对偏斜分布更稳健。
- 分位数描述位置，例如 95% 分位可观察大部分订单上限。
- 标准差描述波动，但不能单独说明分布形状。

报告平均客单价时，同时提供中位数、样本量和时间范围，往往比单个均值更有信息量。

## 2. 抽样与比较

如果数据来自某个渠道或主动填写用户，结论可能只代表该样本，而非所有用户。

比较两个月份时先检查：

- 天数是否相同。
- 是否包含节假日或促销。
- 门店数量是否变化。
- 数据缺失率是否不同。
- 指标是绝对总额还是日均值。

不要把一次波动直接解释为策略效果。置信区间、假设检验和实验设计可帮助量化不确定性，但前提是抽样和实验假设合理，不是套公式就得到真相。

## 3. SQL 基本查询

```sql
SELECT order_id, order_date, store_id, amount_cents
FROM orders
WHERE order_date >= '2026-12-01'
  AND order_date < '2027-01-01'
ORDER BY order_date;
```

日期范围采用“包含开始、不包含结束”，避免下月边界重复。

聚合：

```sql
SELECT
    store_id,
    COUNT(DISTINCT order_id) AS order_count,
    SUM(amount_cents) AS revenue_cents
FROM orders
GROUP BY store_id;
```

`WHERE` 在分组前过滤行，`HAVING` 在分组后过滤组：

```sql
SELECT store_id, SUM(amount_cents) AS revenue_cents
FROM orders
GROUP BY store_id
HAVING SUM(amount_cents) > 100000;
```

`COUNT(*)` 统计行，`COUNT(DISTINCT order_id)` 统计唯一订单，明细表中不能混用。

## 4. 连接与 NULL

```sql
SELECT o.order_id, s.store_name, o.amount_cents
FROM orders AS o
LEFT JOIN stores AS s ON o.store_id = s.store_id;
```

`LEFT JOIN` 保留未匹配订单，门店名可能为 `NULL`。`NULL` 表示未知或缺失，不等于 0 或空字符串；判断使用 `IS NULL`。

连接前确认键唯一性，否则一对多会复制左表金额。数据库查询也要像 pandas merge 一样检查行数和总额。

## 5. Python 中使用参数化查询

```python
import sqlite3

with sqlite3.connect("sales.db") as connection:
    rows = connection.execute(
        """
        SELECT store_id, SUM(amount_cents)
        FROM orders
        WHERE order_date >= ? AND order_date < ?
        GROUP BY store_id
        """,
        (start_date, end_date),
    ).fetchall()
```

不要用 f-string 把用户输入直接拼入 SQL：

```python
# 危险：可能产生 SQL 注入
# f"SELECT * FROM users WHERE name = '{name}'"
```

参数占位符由数据库驱动决定：SQLite DB-API 常用 `?`，其他驱动可能使用 `%s` 或命名参数，按对应文档执行。

## 6. SQL 与 pandas 怎样分工

- 数据库中先筛选大表、做明确聚合，减少传输。
- pandas 适合灵活清洗、探索和报告。
- 复杂指标在两边重复实现时，要用同一批小样例核对。
- 不要一开始把全表 `read_sql("SELECT * FROM huge_table")` 拉进内存。

查询结果也可直接进入 DataFrame，但连接应正确关闭，字段类型和 NULL 转换仍需检查。

## 7. 动手任务：门店 SQL 报表

使用 SQLite 或现有数据库：

1. 建立订单明细表和门店表，定义主键及必要索引。
2. 查询指定月份的门店销售额、唯一订单数和客单价。
3. 使用左连接列出门店，并检查未匹配记录。
4. 使用 `HAVING` 找出高销售门店。
5. 所有日期和门店筛选都使用参数化查询。
6. 将结果与 pandas 对同一小数据集的计算逐项核对。
7. 解释明细行数、订单数和销售额为什么可能呈现不同变化。

## 本章掌握检查

- 我报告均值时会考虑中位数、样本量和分布。
- 我比较月份前先统一天数、范围和业务口径。
- 我能区分 `WHERE`、`HAVING`、行计数和唯一订单计数。
- 我理解连接中的 NULL 与键重复风险。
- 我绝不拼接不可信 SQL 输入，并会对 SQL 与 pandas 结果对账。

## 下一章预告

最后一章完成销售数据分析项目：从原始文件、清洗、指标、SQL 和图表，到可复现报告、自动测试和业务结论。
