# 列表、元组、字典与集合

选择数据结构就是选择数据的组织方式。掌握它们的标准不是背完所有方法，而是看到需求时能说明：为什么用列表而不是集合，为什么用字典而不是一堆平行变量。

## 本章目标

1. 使用列表保存有序、可修改的一组数据。
2. 使用元组表达不应修改或需要解包的固定组合。
3. 使用字典保存键值关系，安全处理不存在的键。
4. 使用集合去重和成员判断。
5. 理解可变对象的别名与复制，避免意外共享修改。

## 1. 列表 `list`：有序且可修改

```python
scores = [80, 92, 75]
scores.append(88)
scores.insert(1, 85)
```

常用操作：

```python
len(scores)
scores[0]
scores[-1]
scores[1:3]
scores.remove(85)  # 删除第一个值等于 85 的元素
scores.pop()       # 删除并返回最后一个元素
```

`remove` 找不到值会抛出 `ValueError`；`pop` 在空列表上会抛出 `IndexError`。删除前应考虑这些边界。

排序有两种形式：

```python
scores.sort()              # 原地修改列表，返回 None
ordered = sorted(scores)   # 返回新列表，原列表不变
```

不要写 `scores = scores.sort()`，否则会把变量变成 `None`。

## 2. 元组 `tuple`：固定组合与解包

```python
point = (10, 20)
x, y = point
```

元组不可原地增删改，适合表示一个位置、一条固定记录或函数返回的多个值。

单个元素元组必须有逗号：

```python
single = (42,)  # 元组
number = (42)   # 只是 int
```

元组不可变不代表其中包含的列表也不可变；如果元组里有列表，该列表仍可修改。

## 3. 字典 `dict`：按键查找值

```python
student = {
    "name": "小明",
    "age": 18,
    "score": 90,
}
```

读取和修改：

```python
student["score"] = 95
print(student["name"])
```

直接读取不存在的键会抛出 `KeyError`。若允许键不存在：

```python
score = student.get("score")       # 不存在时返回 None
score = student.get("score", 0)    # 不存在时返回默认值 0
```

若键存在但值本来就是 `None`，`get` 无法单独区分“不存在”和“值为 None”，需要结合 `key in student` 判断。

遍历：

```python
for key, value in student.items():
    print(key, value)
```

字典键必须可哈希，常用字符串、数字和不含可变元素的元组；列表不能作为字典键。

## 4. 集合 `set`：唯一成员与集合运算

```python
tags = {"python", "backend"}
tags.add("python")
print(tags)  # 不会保留两个 python
```

常用操作：

```python
"python" in tags
tags.discard("java")  # 不存在也不报错

first = {1, 2, 3}
second = {2, 3, 4}
print(first & second)  # 交集 {2, 3}
print(first | second)  # 并集 {1, 2, 3, 4}
print(first - second)  # 差集 {1}
```

集合不保证按插入顺序作为业务排序依据。需要稳定输出顺序时，显式 `sorted(tags)`。

## 5. 别名与复制

```python
first = [1, 2]
second = first
second.append(3)
print(first)  # [1, 2, 3]
```

`second = first` 没有复制列表，只是两个名字指向同一个列表。

浅复制：

```python
second = first.copy()
second.append(4)  # 不影响 first
```

但列表中若还嵌套可变对象，浅复制仍共享内部对象。需要完全独立的嵌套结构时，使用 `copy.deepcopy`，并先确认确实有必要。

## 6. 怎样选择

| 需求 | 常用结构 |
|---|---|
| 有序列表、会增删 | `list` |
| 固定记录、解包返回 | `tuple` |
| 按唯一键找对应值 | `dict` |
| 去重、成员判断、交并集 | `set` |
| 一组带字段记录 | `list[dict]`，后面可升级为 dataclass |

例如通讯录：

```python
contacts = [
    {"name": "小明", "phone": "123"},
    {"name": "小红", "phone": "456"},
]
```

比 `names = [...]`、`phones = [...]` 两个平行列表更不容易错位。

## 7. 动手任务：课程选课系统

使用列表和字典实现：

1. 每门课包含名称、容量、已选学生集合。
2. 学生重复选同一门课时提示，不重复计数。
3. 容量满时拒绝加入。
4. 退选不存在的学生时提示，不崩溃。
5. 列出课程及人数，人数通过集合长度计算，不维护容易失同步的额外计数器。
6. 增加“两个学生的共同课程”功能，使用集合交集。

验收时重点测试重复选课、容量刚好满、退选不存在和共同课程为空。

## 本章掌握检查

- 我能根据顺序、键值、唯一性选择数据结构。
- 我知道 `sort()` 与 `sorted()` 的区别。
- 我能用 `get`、`in` 和 `items` 正确处理字典。
- 我理解赋值可能产生别名，而不是复制。
- 我不会用平行列表硬凑一条记录，也不会依赖集合的业务顺序。

## 下一章预告

下一章用函数组织这些数据处理逻辑，讲清参数、默认值、返回值和作用域，并避开可变默认参数等隐蔽陷阱。
