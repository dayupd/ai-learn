# 推导式、生成器、装饰器与上下文管理器

这些特性常被称为“Pythonic”，但真正的 Pythonic 不是一行写完所有事，而是清楚表达意图、减少样板、正确处理资源。

## 本章目标

1. 使用列表、字典和集合推导式表达简单转换与筛选。
2. 理解可迭代对象、迭代器和生成器的关系。
3. 使用 `yield` 逐条产生数据，处理大文件时控制内存。
4. 编写简单装饰器，并用 `functools.wraps` 保留原函数信息。
5. 理解上下文管理器和 `with` 的进入、退出约定。

## 1. 推导式：简单的转换与筛选

```python
numbers = [1, 2, 3, 4]
squares = [number * number for number in numbers]
evens = [number for number in numbers if number % 2 == 0]
```

等价于循环：

```python
squares = []
for number in numbers:
    squares.append(number * number)
```

推导式适合一眼能看懂的转换。多层循环、多个条件和复杂异常处理堆在一起时，应改回普通循环。

字典和集合：

```python
names = ["Ann", "Bob"]
lengths = {name: len(name) for name in names}
unique_lengths = {len(name) for name in names}
```

## 2. 可迭代对象与迭代器

列表是可迭代对象，可以用 `for` 遍历；迭代器负责记住当前遍历位置，并通过 `next` 逐次返回值。

```python
numbers = [10, 20]
iterator = iter(numbers)

print(next(iterator))  # 10
print(next(iterator))  # 20
# 再 next 会抛出 StopIteration，for 循环会自动处理这个结束信号
```

`for` 循环隐藏了 `iter`、`next` 和 `StopIteration` 的细节。文件、生成器和很多数据流都遵循这一协议。

## 3. 生成器：按需产生数据

```python
def countdown(number):
    while number > 0:
        yield number
        number -= 1

for value in countdown(3):
    print(value)
```

包含 `yield` 的函数调用后返回生成器，不会立刻把函数体全部执行完。每次请求下一个值时运行到 `yield`，下次从原位置继续。

逐行读取大文件：

```python
def read_nonempty_lines(path):
    with open(path, "r", encoding="utf-8") as file:
        for line in file:
            cleaned = line.strip()
            if cleaned:
                yield cleaned
```

调用者逐条处理：

```python
for line in read_nonempty_lines("large.txt"):
    process(line)
```

文件由生成器中的 `with` 管理。消费方应及时遍历或关闭生成器，不要创建后长期闲置资源。

生成器通常只能向前消费一次；需要重复遍历时重新调用函数，不要假设它像列表一样随时从头开始。

## 4. 装饰器：包装可调用对象

装饰器接收函数并返回包装后的函数：

```python
from functools import wraps


def log_call(function):
    @wraps(function)
    def wrapper(*args, **kwargs):
        print(f"调用 {function.__name__}")
        return function(*args, **kwargs)
    return wrapper


@log_call
def add(a, b):
    return a + b
```

`@log_call` 等价于 `add = log_call(add)`。`wrapper` 接收任意位置与关键字参数，再把它们传给原函数，并返回原结果。

`wraps` 保留原函数名、docstring 等元数据。写通用装饰器时应带上。

装饰器适合日志、计时、权限检查等横切逻辑，但隐藏网络请求、强制退出等副作用会让调用者难以理解。

## 5. 上下文管理器：可靠配对进入与退出

`with open(...) as file` 的价值是离开代码块时自动关闭文件。上下文管理器实现 `__enter__` 和 `__exit__`，或使用 `contextlib.contextmanager`：

```python
from contextlib import contextmanager

@contextmanager
def managed_resource():
    print("获取资源")
    try:
        yield "资源"
    finally:
        print("释放资源")

with managed_resource() as resource:
    print(resource)
```

`yield` 前的内容对应进入，`yield` 提供 `as` 后面的值，`finally` 确保正常或异常离开都执行释放。

这里同时出现生成器和上下文管理器概念，但用途不同：生成器 `yield` 逐条产出数据；`@contextmanager` 中通常只 `yield` 一次，用来划分资源进入与退出。

## 6. 什么时候不要用高级特性

- 推导式需要读者反复拆解：改普通循环。
- 装饰器让业务行为不可见：改成明确函数调用。
- 生成器需要多次随机访问：直接列表或重建迭代器。
- 资源已有标准 `with` 支持：不要重新实现文件管理。

可读性和可测试性永远比“看起来高级”重要。

## 7. 动手任务：大文件日志分析器

实现：

1. 生成器函数逐行读取日志，忽略空行。
2. 另一个生成器只产生包含 `ERROR` 的行。
3. 统计错误总数，不把整个文件一次性读入列表。
4. 编写计时装饰器，记录分析耗时并返回原结果。
5. 使用 `wraps`，检查包装后函数名没有变成 `wrapper`。
6. 测试空文件、无错误、多行错误和 UTF-8 内容。

额外回答：如果程序遍历到一半主动停止，生成器中的文件为什么仍应被及时关闭？可以从及时消费、显式关闭和 `with` 的作用分析。

## 本章掌握检查

- 我只用推导式表达简单、清晰的转换和筛选。
- 我能解释迭代器的位置和 `StopIteration`。
- 我理解生成器按需执行、通常只能消费一次。
- 我会写保留原函数信息的装饰器。
- 我理解 `with` 与 `finally` 如何保证异常路径上的资源释放。

## 下一章预告

下一章把常用标准库串起来处理真实任务：时间、JSON、CSV、正则、计数器和日志，减少不必要的第三方依赖。
