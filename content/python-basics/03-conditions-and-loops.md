# 条件、循环与程序控制

本章让程序具备“判断”和“重复”的能力。重点不只是记住 `if` 和 `for`，而是能准确描述条件、边界和循环结束方式。

## 本章目标

1. 使用比较、逻辑运算和真值判断构造条件。
2. 用 `if / elif / else` 编写顺序明确的分支。
3. 使用 `range`、`for` 和 `while` 处理重复任务。
4. 正确使用 `break`、`continue`，避免死循环。
5. 处理空输入、范围边界和非法菜单等实际问题。

## 1. 条件与缩进

```python
score = 75

if score >= 90:
    print("优秀")
elif score >= 60:
    print("及格")
else:
    print("需要努力")
```

Python 用缩进表示代码块，同一代码块保持一致缩进，推荐 4 个空格。`elif` 会按顺序检查，命中后跳过后续分支，因此更具体或更高的条件通常先写。

比较可以直接连接：

```python
if 0 <= score <= 100:
    print("分数范围有效")
```

这比拆成重复条件更清楚。

## 2. 比较、逻辑与真值

```python
age >= 18
name == "admin"
status != "closed"
```

逻辑运算：

```python
if age >= 18 and has_ticket:
    print("可以进入")

if is_admin or is_owner:
    print("可以编辑")

if not is_finished:
    print("继续")
```

Python 会把空字符串、空容器、0、`None` 等视为假，非空容器等视为真：

```python
if items:
    print("列表非空")
```

但不要为了简短牺牲语义：

- 判断 `None`：使用 `value is None`。
- 判断数字是否大于零：明确写 `value > 0`。
- 判断字符串相等：使用 `==`，不要用 `is` 比较内容。

## 3. `for`：遍历已知序列或范围

```python
for number in range(1, 6):
    print(number)
```

`range(1, 6)` 包含 1，不包含 6，因此输出 1 到 5。

常见形式：

```python
range(5)        # 0、1、2、3、4
range(1, 5)     # 1、2、3、4
range(0, 10, 2) # 0、2、4、6、8
```

遍历列表时直接使用元素，不必为了下标而创建下标：

```python
names = ["Ann", "Bob"]
for name in names:
    print(name)
```

确实同时需要序号和内容时：

```python
for index, name in enumerate(names, start=1):
    print(index, name)
```

## 4. `while`：条件成立时继续

```python
attempts = 0

while attempts < 3:
    print("还可以尝试")
    attempts += 1
```

写 `while` 前必须明确：哪个状态会改变，最终如何结束。若没有 `attempts += 1`，条件会一直成立。

输入菜单是典型场景：

```python
while True:
    choice = input("输入 q 退出，其他键继续：").strip().lower()
    if choice == "q":
        break
    print("继续处理")
```

`while True` 可以表达持续服务，但 `break` 的位置必须清楚。若退出条件很多，应重新组织函数或状态，不要藏多个意外出口。

## 5. `break` 与 `continue`

```python
for number in range(10):
    if number % 2 == 0:
        continue
    if number > 7:
        break
    print(number)
```

- `continue` 跳过本轮，进入下一轮。
- `break` 结束当前循环。

嵌套循环中的 `break` 只结束当前这一层。若需要从多层复杂循环退出，可把逻辑提成函数并使用返回值。

## 6. 完整示例：成绩统计

```python
scores_text = input("请输入用空格分隔的成绩：")
parts = scores_text.split()
scores = []

for part in parts:
    score = int(part)
    if 0 <= score <= 100:
        scores.append(score)

if not scores:
    print("没有有效成绩")
else:
    average = sum(scores) / len(scores)
    passed = 0

    for score in scores:
        if score >= 60:
            passed += 1

    print(f"有效成绩数：{len(scores)}")
    print(f"平均分：{average:.2f}")
    print(f"及格人数：{passed}")
```

这里 `split` 先拆分输入，`for` 逐项转换和筛选，最后处理空列表。若某一项不是数字，`int` 会抛出 `ValueError`；第 6 章学习异常后再完善为逐项容错。

## 7. 动手任务：数字分析与 FizzBuzz

分别完成两个任务：

1. 对 1 到 100 执行 FizzBuzz：3 的倍数输出 `Fizz`，5 的倍数输出 `Buzz`，同时是 3 和 5 的倍数输出 `FizzBuzz`，否则输出数字。
2. 不断读取用户输入，直到输入 `q`；统计有效整数数量、总和和最大值。暂时保证测试输入都是合法整数或 `q`，异常版本留到第 6 章。

FizzBuzz 的关键是组合条件必须先判断，否则会被单独的 3 或 5 倍数条件截获。

## 本章掌握检查

- 我能正确排列多个分支，不让宽条件遮住窄条件。
- 我知道 `range` 不包含终点，并能使用 `enumerate`。
- 我的每个 `while` 都有明确结束条件。
- 我能解释 `break`、`continue` 和空容器真值判断。
- 我不会用 `is` 比较字符串内容，也不会忽略空列表。

## 下一章预告

下一章深入学习列表、元组、字典和集合，让程序能组织更复杂的数据，并理解修改、复制与共享引用带来的影响。
