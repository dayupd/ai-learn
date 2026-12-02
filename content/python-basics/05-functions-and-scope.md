# 函数、参数与作用域

函数的核心价值是把一个明确任务命名并隔离。好的函数让主程序像目录，让测试能直接验证逻辑，也让修改不必波及整个文件。

## 本章目标

1. 定义函数，正确使用位置参数、关键字参数和默认值。
2. 使用返回值把结果交给调用者，区分返回与打印。
3. 避免可变默认参数和隐式全局状态。
4. 理解局部作用域及变量查找。
5. 写出职责单一、容易测试的函数，并使用 docstring 说明意图。

## 1. 定义与调用

```python
def calculate_total(price, count):
    return price * count

result = calculate_total(19.9, 3)
print(result)
```

定义函数时不会执行函数体，调用时才执行。`return` 同时结束函数并把结果交回调用处。

### 返回不等于打印

```python
def add(a, b):
    return a + b
```

返回值可以被继续计算、保存或测试：

```python
answer = add(2, 3)
```

如果函数只 `print(a + b)`，调用者只能看到文字，无法方便地使用计算结果。业务函数优先返回数据，展示函数再负责打印。

## 2. 位置参数与关键字参数

```python
def create_user(name, role="user", active=True):
    return {"name": name, "role": role, "active": active}
```

调用：

```python
create_user("小明")
create_user("小红", role="admin")
create_user(name="小王", active=False)
```

关键字参数让含义更清楚，也能减少多个同类型参数传错顺序。有默认值的参数应放在无默认值参数之后。

默认参数只在确实需要时使用，不要为了少传参数藏起重要配置。

## 3. 可变默认参数陷阱

不要这样写：

```python
def add_item(item, items=[]):
    items.append(item)
    return items
```

默认列表只在函数定义时创建一次，多次调用会共享它，导致数据意外累积。

正确写法：

```python
def add_item(item, items=None):
    if items is None:
        items = []
    items.append(item)
    return items
```

更纯粹的设计是让调用者显式传入列表，或者让函数只返回新列表。关键原则是：不把可变对象当作共享默认值。

## 4. 返回多个值

```python
def analyze(numbers):
    if not numbers:
        return None
    return min(numbers), max(numbers), sum(numbers) / len(numbers)

result = analyze([1, 2, 3])
if result is not None:
    lowest, highest, average = result
```

Python 实际返回的是一个元组，再通过解包赋值。若返回字段越来越多，应改用字典、dataclass 或专门结果类型，不要让调用者记六个位置。

空输入返回 `None` 是一种选择，但调用者必须检查；也可以返回带明确默认值的结果或抛出异常，关键是接口约定一致。

## 5. 作用域与变量查找

```python
def demo():
    message = "局部变量"
    print(message)

# print(message)  # 错误：message 不在全局作用域
```

函数内部赋值默认创建局部变量。读取名字时，Python 会按局部、外层、全局、内置的顺序查找。

避免依赖可变全局变量：

```python
total = 0

def bad_add(value):
    global total
    total += value
```

这种函数结果依赖调用历史，测试会相互影响。更好的是显式传递和返回：

```python
def add_to_total(total, value):
    return total + value
```

函数参数已经提供了数据入口，返回值提供了出口，通常不需要 `global`。

## 6. 让函数容易测试

不推荐：

```python
def calculate():
    # 同时读取输入、写文件、请求网络、打印结果
    ...
```

更好的拆分：

```python
def calculate_discount(price, rate):
    if not 0 <= rate <= 1:
        raise ValueError("rate 必须在 0 到 1 之间")
    return price * (1 - rate)
```

这类纯计算函数给定输入就得到确定结果，不依赖终端和网络，最容易测试。

推荐拆成：

- 输入函数：读取并做基本转换。
- 业务函数：处理数据。
- 输出函数：格式化展示。
- 存储函数：负责保存与加载。

## 7. docstring 与类型提示

```python
def calculate_discount(price: float, rate: float) -> float:
    """按 0 到 1 的折扣率计算折后价格。"""
    if not 0 <= rate <= 1:
        raise ValueError("rate 必须在 0 到 1 之间")
    return price * (1 - rate)
```

docstring 解释用途和约定，类型提示说明期望类型。类型提示主要供编辑器、检查工具和读者使用，普通 Python 运行不会自动替你完成所有运行时校验。

## 8. 动手任务：重构计算器

把第 3 章计算器拆成：

```python
def add(a, b): ...
def subtract(a, b): ...
def multiply(a, b): ...
def divide(a, b): ...
def calculate(a, operator, b): ...
```

要求：

1. 计算函数只返回结果，不直接打印。
2. `divide` 在除数为零时抛出 `ValueError`，第 6 章再处理它。
3. `calculate` 对未知运算符抛出 `ValueError`。
4. 主程序负责输入、调用和输出。
5. 用固定输入测试四个运算、除零和非法运算符。

最后检查：如果修改加法逻辑，是否只需要改 `add` 和一个对应测试？

## 本章掌握检查

- 我能区分返回结果和打印结果。
- 我会使用关键字参数提高可读性。
- 我不会把列表或字典作为共享可变默认参数。
- 我能通过参数和返回值替代不必要的全局状态。
- 我的函数职责明确，并能用 docstring 和类型提示说明约定。

## 下一章预告

下一章让程序具备持久化和容错能力：使用 `pathlib` 与文件、理解 `with`、读取异常栈，并用 `try/except` 处理可以恢复的错误。
