# 分组、聚合、连接与表形转换

数据分析的核心不是逐行循环，而是把问题表达成“按什么分组、计算什么指标、怎样关联另一张表、结果应该长表还是宽表”。

## 本章目标

1. 使用 `groupby` 和命名聚合计算业务指标。
2. 区分 `agg`、`transform` 和 `apply`。
3. 使用 `merge` 连接表，并用 `validate` 防止键关系错误。
4. 使用 `concat`、`pivot_table` 和 `melt` 改变表形。
5. 对连接前后行数和指标总量做对账。

## 1. 分组聚合

```python
summary = (
    sales.groupby("store")
    .agg(
        revenue=("amount", "sum"),
        orders=("order_id", "nunique"),
        avg_order=("amount", "mean"),
    )
    .reset_index()
)
```

命名聚合明确输出列名：`revenue` 是销售额总和，`orders` 是唯一订单数，`avg_order` 是平均明细金额。

若一张订单有多行商品明细，`amount.mean()` 不一定是真正订单均值。应先按订单汇总，再计算订单均值。指标必须和“每行代表什么”一致。

## 2. `agg`、`transform` 与 `apply`

- `agg`：每组得到一个或几个汇总值。
- `transform`：返回与原始行对齐的结果。
- `apply`：更通用，但常常更慢、类型也更难预测。

为每条明细添加门店总额：

```python
sales["store_total"] = sales.groupby("store")["amount"].transform("sum")
```

分组后仍保留原行数，这是 `transform` 与 `agg` 的关键区别。

只有确实需要自定义整组逻辑时才使用 `apply`，并检查返回形状和性能。

## 3. 表连接 `merge`

```python
result = orders.merge(
    customers,
    on="customer_id",
    how="left",
    validate="many_to_one",
    indicator=True,
)
```

- `how="left"`：保留左表全部订单。
- `validate="many_to_one"`：要求左表客户可重复，右表客户键唯一。
- `indicator=True`：生成 `_merge`，标记左右匹配情况。

检查：

```python
print(result["_merge"].value_counts())
print(len(orders), len(result))
```

若右表键意外重复，行数可能膨胀、销售额被重复计算。`validate` 能把假设变成显式检查，比事后发现金额翻倍更好。

常见连接：

- `inner`：只保留匹配。
- `left`：保留左表。
- `outer`：保留双方所有键。
- 不要默认用 `inner`，因为未匹配数据会悄悄消失。

## 4. 纵向堆叠 `concat`

```python
all_months = pd.concat(
    [january, february],
    ignore_index=True,
)
```

堆叠前检查列名、类型、单位和日期范围是否一致。若需要追溯来源，先为每个表添加 `source_month` 列，而不是堆叠后无法区分。

`ignore_index=True` 只重置行索引，不会解决重复订单号等业务问题。

## 5. 长表与宽表

长表通常每行一个观察，便于分组和绘图：

```text
date | store | metric | value
```

宽表把不同指标展开成列：

```python
wide = sales.pivot_table(
    index="date",
    columns="store",
    values="amount",
    aggfunc="sum",
    fill_value=0,
)
```

`pivot_table` 会聚合重复组合；若你希望一对一重建且重复时报错，应使用 `pivot`。

宽表转长表：

```python
long = wide.reset_index().melt(
    id_vars="date",
    var_name="store",
    value_name="amount",
)
```

绘图和分组通常偏好长表，展示报表可能偏好宽表。表形是表达选择，不是哪种永远更正确。

## 6. 指标对账

每次连接或转换后至少检查：

- 行数变化是否符合连接关系。
- 金额总量是否变化。
- 主键是否重复。
- 未匹配数量是否符合预期。
- 分组汇总之和是否能回到总体。

```python
assert result["amount"].sum() == orders["amount"].sum()
```

只有确认连接不会复制金额且金额无特殊缺失处理时，这个断言才成立。断言应表达真实不变量，不是随手添加。

## 7. 动手任务：门店经营指标

基于订单明细表和门店信息表：

1. 先按订单汇总，再计算门店订单数、销售额和客单价。
2. 用 `transform` 给明细添加门店总额。
3. 用 `merge` 关联门店城市，设置正确 `validate`。
4. 输出未匹配门店清单，并防止金额重复。
5. 生成“日期 × 门店”的销售额宽表，再转回长表。
6. 对连接和转换前后的总额、行数写自动检查。
7. 解释客单价为什么不能直接对明细金额求平均。

## 本章掌握检查

- 我根据行粒度选择聚合方式，不会混淆订单与明细。
- 我能用 `transform` 保留原行数。
- 我连接时明确 `how`、`validate` 和未匹配处理。
- 我知道长表和宽表各自适合什么。
- 我每次转换都会做行数、键和金额对账。

## 下一章预告

下一章学习探索性分析和可视化：用合适图形回答分布、趋势、关系与对比问题，同时避免误导性坐标和过度装饰。
