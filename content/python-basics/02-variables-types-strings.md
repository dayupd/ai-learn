# 变量、基本类型与字符串

程序需要保存和处理数据。本章会讲清变量与值的关系、常见类型、输入转换，以及最常用的字符串操作。这些是后续所有分支都会反复使用的基本功。

## 本章目标

1. 使用有意义的变量名保存值，理解赋值与重新绑定。
2. 区分 `int`、`float`、`bool`、`str` 和 `None`。
3. 把 `input` 得到的字符串安全地转换为数字。
4. 使用索引、切片、f-string 和常用字符串方法。
5. 理解字符串不可变，以及浮点数不适合精确财务累计。

## 1. 变量与赋值

```python
age = 18
name = "小明"
```

`=` 表示把右侧值绑定到左侧名字，不是数学中的相等判断。

```python
age = age + 1
```

这行先计算右侧的 `age + 1`，再让 `age` 指向新结果。重新赋值后，原来的值若没有别处使用，会由 Python 在适当时机清理。

Python 中变量不需要提前声明类型，但每个值都有类型：

```python
print(type(18))       # <class 'int'>
print(type(18.0))     # <class 'float'>
print(type("18"))     # <class 'str'>
```

变量可以稍后绑定其他类型的值，但实际项目不应随意利用这一点；同一个名字保持用途和类型稳定，更容易理解。

## 2. 常见类型

| 类型 | 用途 | 示例 |
|---|---|---|
| `int` | 整数 | `count = 3` |
| `float` | 浮点数 | `height = 1.75` |
| `bool` | 真或假 | `is_ready = True` |
| `str` | 文字 | `name = "Ann"` |
| `NoneType` | 没有值或尚未提供值 | `result = None` |

`None` 不是空字符串，也不是数字 0。判断它通常使用：

```python
if result is None:
    print("没有结果")
```

类型转换：

```python
age = int("18")
price = float("19.9")
text = str(42)
```

转换可能失败，例如 `int("十八")` 会抛出 `ValueError`。异常处理会在第 6 章系统学习。

## 3. 输入数字并计算

```python
name = input("名字：")
age_text = input("年龄：")
age = int(age_text)
next_year = age + 1

print(f"{name}，明年你就 {next_year} 岁了。")
```

`age_text` 和 `age` 使用不同名字，能清楚区分原始输入与转换后的整数。熟练后可以写 `age = int(input("年龄："))`，但入门阶段拆开更容易排错。

## 4. 字符串索引与切片

```python
word = "Python"
```

索引从 0 开始：

```python
print(word[0])   # P
print(word[-1])  # n，最后一个字符
print(len(word)) # 6
```

切片：

```python
print(word[0:3])  # Pyt
print(word[:3])   # Pyt
print(word[3:])   # hon
print(word[::-1]) # nohtyP
```

切片包含起点，不包含终点。越界索引会抛 `IndexError`，而多数切片会宽容地截断范围，不要因此忽略索引逻辑。

## 5. 字符串不可变

```python
word = "Python"
# word[0] = "J"  # 错误：字符串不能原地修改
```

应创建新字符串：

```python
new_word = "J" + word[1:]
```

常用方法也不会修改原字符串，而是返回新结果：

```python
raw = "  Hello Python  "
cleaned = raw.strip()
lowered = cleaned.lower()
replaced = cleaned.replace("Python", "World")
```

- `strip()`：去掉两端空白。
- `lower()` / `upper()`：转换大小写。
- `replace(old, new)`：替换内容。
- `startswith()` / `endswith()`：判断前缀或后缀。
- `split()`：按分隔符拆分，得到列表。

如果需要在原变量中保存结果，要明确重新赋值：`raw = raw.strip()`。

## 6. f-string：优先使用的格式化方式

```python
name = "小明"
score = 92.5

print(f"{name} 的成绩是 {score}")
print(f"保留两位小数：{score:.2f}")
print(f"表达式也可以计算：{score + 5}")
```

f-string 会在 `{}` 中计算表达式。格式说明如 `:.2f` 控制显示精度，但不会把原变量变成更精确的类型。

## 7. 浮点数与金额

```python
print(0.1 + 0.2)  # 可能显示 0.30000000000000004
```

这是二进制浮点表示带来的正常限制。一般科学计算可接受误差；精确金额可以：

- 入门项目用整数保存“分”。
- 需要十进制小数时使用 `decimal.Decimal`，并从字符串创建：`Decimal("0.1")`。

不要因为 `round` 能隐藏显示误差，就认为底层计算已经精确。

## 8. 动手任务：温度转换器

编写 `temperature.py`：

1. 输入摄氏温度并转换为 `float`。
2. 使用公式 `华氏度 = 摄氏度 × 9 / 5 + 32`。
3. 用 f-string 输出两位小数。
4. 分别测试 `0`、`100`、`36.5` 和负数。
5. 额外输入城市名，输出“某城市当前温度为……”。

验收时手算 `0°C = 32°F`、`100°C = 212°F`，确认公式和输出格式都正确。

## 本章掌握检查

- 我能区分 `"18"` 与 `18`，并在计算前完成转换。
- 我能解释赋值、类型和 `None`。
- 我能使用索引、切片、`len` 和至少三种字符串方法。
- 我知道字符串方法返回新字符串。
- 我能用 f-string 格式化输出，并理解浮点金额的风险。

## 下一章预告

下一章学习条件和循环，让程序能根据数据作决定、重复处理任务，并正确处理边界条件。
