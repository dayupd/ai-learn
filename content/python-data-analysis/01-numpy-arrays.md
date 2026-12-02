# NumPy：数组、向量化与轴

NumPy 是数据分析和科学计算的基础。pandas、scikit-learn 和很多 AI 工具都建立在类似数组思维上。重点不是背函数，而是理解形状、数据类型、轴和向量化。

## 本章目标

1. 创建并检查 `ndarray` 的 `shape`、`dtype` 和维度。
2. 使用向量化、布尔筛选和广播代替不必要的 Python 循环。
3. 正确理解 `axis=0` 与 `axis=1`。
4. 区分视图和副本，避免修改互相污染。
5. 识别 `NaN`、整数类型和浮点精度对统计的影响。

## 1. 数组与基本属性

```python
import numpy as np

values = np.array([
    [10, 20, 30],
    [40, 50, 60],
])

print(values.shape)  # (2, 3)
print(values.ndim)   # 2
print(values.dtype)  # 整数类型，具体名称由平台决定
print(values.size)   # 6
```

`shape` 按维度描述长度：上例是 2 行、3 列。进行矩阵或列统计前先看形状，不要凭打印外观猜。

创建常用数组：

```python
np.zeros((2, 3))
np.ones(4)
np.arange(0, 10, 2)
np.linspace(0, 1, 5)
```

`arange` 不包含终点；浮点范围需要固定数量时，`linspace` 通常更直观。

## 2. 向量化

逐元素计算：

```python
prices = np.array([10.0, 20.0, 30.0])
discounted = prices * 0.8
```

不需要自己写循环。NumPy 将操作应用于整个数组，代码更短，通常也更快。

布尔筛选：

```python
scores = np.array([45, 80, 92, 60])
passed = scores[scores >= 60]
print(passed)  # [80 92 60]
```

`scores >= 60` 会生成同形状布尔数组，再用它选取元素。多个条件必须分别加括号：

```python
scores[(scores >= 60) & (scores < 90)]
```

这里使用 `&`、`|`，而不是 Python 的 `and`、`or`。

## 3. 广播

```python
data = np.array([
    [1, 2, 3],
    [4, 5, 6],
])
offset = np.array([10, 20, 30])
print(data + offset)
```

形状为 `(3,)` 的 `offset` 会按兼容规则扩展到两行。广播不是任意形状都能组合；从最末尾维度向前比较，对应维度需要相等或其中一个为 1。

如果结果形状不符合预期，先打印双方 `shape`，不要靠反复转置碰运气。

## 4. 轴：沿哪个维度汇总

```python
values = np.array([
    [10, 20, 30],
    [40, 50, 60],
])

print(values.sum(axis=0))  # [50 70 90]，按行方向压缩，得到每列结果
print(values.sum(axis=1))  # [60 150]，按列方向压缩，得到每行结果
print(values.mean())       # 所有元素的平均值
```

实用理解：`axis=0` 后“第 0 个维度”消失，剩余每列一个结果；`axis=1` 后“第 1 个维度”消失，剩余每行一个结果。更高维数组也先观察哪个维度被压缩。

## 5. 视图与副本

```python
values = np.arange(6)
part = values[1:4]
part[0] = 100
print(values)  # 原数组可能被修改，因为切片常返回视图
```

基本切片常返回共享数据的视图。需要独立副本时明确：

```python
part = values[1:4].copy()
```

视图能节省内存，但修改前必须知道是否共享。不要依靠“看起来像新变量”判断。

## 6. 缺失值与浮点

```python
values = np.array([1.0, np.nan, 3.0])
print(np.isnan(values))
print(np.nanmean(values))  # 2.0
```

`NaN` 与自身比较也不相等，应使用 `np.isnan`。普通 `mean` 遇到 `NaN` 可能传播缺失，`nanmean` 会忽略，但是否可以忽略必须由业务决定。

`int` 数组不能直接安全地表示 `NaN`；读入含缺失数据时类型可能变为浮点。金额等精确十进制数据仍需谨慎使用浮点。

## 7. 动手任务：多门店销售数组

使用二维数组表示 4 家门店 7 天的销售额：

1. 计算每家门店周总额和每天全部门店总额。
2. 找出每家门店最高销售日，可使用 `argmax`。
3. 对销售额做统一九折，保留原数组不变。
4. 用布尔筛选找出所有超过阈值的销售额。
5. 修改一个切片前后分别使用视图和 `.copy()`，验证差别。
6. 加入 `NaN`，分别比较 `mean` 与 `nanmean`，说明业务上是否允许忽略。

## 本章掌握检查

- 我拿到数组会先检查 `shape` 和 `dtype`。
- 我能用向量化与布尔条件替代逐元素循环。
- 我能通过“哪个维度被压缩”判断轴。
- 我知道切片可能共享数据，需要独立时会 `.copy()`。
- 我不会把 `NaN`、浮点显示和业务缺失处理混为一谈。

## 下一章预告

NumPy 擅长规则数值数组；真实表格还有列名、混合类型和缺失标记。下一章进入 pandas DataFrame，学习读取、检查、选择和修改表格数据。
