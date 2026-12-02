# 文件、路径与异常处理

程序关闭后仍要保留数据，就需要文件；面对错误输入、缺失文件和写入失败，就需要异常处理。可靠程序不是假设一切正常，而是知道失败时该怎样反馈和恢复。

## 本章目标

1. 使用 `pathlib.Path` 构造路径并处理 UTF-8 文本。
2. 理解当前工作目录与源文件目录的区别。
3. 使用 `with` 自动关闭文件。
4. 阅读 Traceback，并捕获具体、可恢复的异常。
5. 实现安全的输入循环和尽量不容易留下半份文件的保存方式。

## 1. 使用 `pathlib` 管理路径

```python
from pathlib import Path

data_dir = Path("data")
data_dir.mkdir(exist_ok=True)
file_path = data_dir / "notes.txt"
```

`/` 在这里用于拼接路径，会自动适配当前操作系统的路径分隔符。不要手工拼接 `"data\\" + name` 之类平台相关字符串。

常用操作：

```python
file_path.exists()
file_path.is_file()
file_path.name
file_path.suffix
file_path.parent
```

路径存在不代表一定是文件，需要时同时检查 `is_file()`。

## 2. 相对路径以当前工作目录为基准

```python
Path("data/notes.txt")
```

它是相对于“你运行命令时所在的目录”，不是默认相对于 `.py` 文件所在目录。

若项目数据必须固定放在项目目录，可建立：

```python
BASE_DIR = Path(__file__).resolve().parent
DATA_PATH = BASE_DIR / "data" / "notes.txt"
```

打包成更复杂应用后资源位置可能变化，需要按打包方案处理；对当前脚本项目，这种方式比依赖启动目录稳定。

## 3. 读写 UTF-8 文本

```python
from pathlib import Path

path = Path("notes.txt")
path.write_text("第一条笔记\n", encoding="utf-8")
content = path.read_text(encoding="utf-8")
print(content)
```

始终明确 `encoding="utf-8"`，不要依赖系统默认编码。

`write_text` 默认覆盖整个文件。若只想追加：

```python
with path.open("a", encoding="utf-8") as file:
    file.write("新的一条\n")
```

`with` 会在离开代码块时自动关闭文件，包括异常路径。

读取大文件时逐行处理，避免一次性读入：

```python
with path.open("r", encoding="utf-8") as file:
    for line in file:
        print(line.rstrip("\n"))
```

## 4. Traceback：从调用链定位错误

故意执行：

```python
int("abc")
```

会抛出 `ValueError`。运行复杂程序时，Traceback 会显示错误经过的函数调用。重点查看：

1. 最下方的异常类型与信息。
2. 最下方属于你自己代码的调用位置。
3. 向上追踪输入是怎样传进来的。

不要只看最后一行就随意修改所有相关函数；先确认哪个值不符合预期。

## 5. 捕获具体异常并恢复

```python
def read_age():
    while True:
        text = input("请输入年龄：").strip()
        try:
            age = int(text)
        except ValueError:
            print("年龄必须是整数")
            continue

        if not 0 <= age <= 150:
            print("年龄超出合理范围")
            continue

        return age
```

`try` 中只放最可能抛出目标异常的代码。这里转换失败可以明确恢复，因此提示并重新输入。

不推荐：

```python
try:
    ...
except:
    pass
```

它会隐藏包括拼写错误在内的各种问题，让程序带着错误状态继续运行。

常见结构：

```python
try:
    content = path.read_text(encoding="utf-8")
except FileNotFoundError:
    content = ""
except UnicodeDecodeError:
    print("文件不是预期的 UTF-8 文本")
    raise
```

能处理就处理；不能处理就记录上下文并继续抛出，不要全部吞掉。

## 6. 自己抛出有意义的异常

```python
def calculate_average(numbers):
    if not numbers:
        raise ValueError("numbers 不能为空")
    return sum(numbers) / len(numbers)
```

业务函数发现输入违反约定时，可抛出 `ValueError`。调用者决定是否恢复。异常不是普通返回值的替代品；空列表若属于正常业务，也可以直接返回 0 或明确结果类型。

`finally` 用于无论成功失败都要执行的收尾，但有 `with` 管理文件时通常不必再手写关闭。

## 7. 保存时减少半份文件风险

直接覆盖正式文件时，若中途失败可能留下不完整内容。可采用临时文件再替换：

```python
def save_text(path: Path, content: str):
    path.parent.mkdir(parents=True, exist_ok=True)
    temporary = path.with_suffix(path.suffix + ".tmp")
    temporary.write_text(content, encoding="utf-8")
    temporary.replace(path)
```

`replace` 在同一文件系统内用于替换目标文件。它能降低中途写入留下半份内容的概率，但不等于完整备份系统；重要数据仍需额外备份和并发控制。

## 8. 动手任务：可恢复的笔记程序

实现一个笔记工具：

1. 启动时读取 UTF-8 文本；文件不存在则从空笔记开始。
2. 支持新增、列表、删除指定序号、保存退出。
3. 删除前检查序号，非法数字输入不会崩溃。
4. 保存使用临时文件替换。
5. 文件编码错误时明确报告，不静默覆盖原文件。
6. 测试首次运行、正常重启、非法序号、空内容和文件编码错误。

## 本章掌握检查

- 我的文本读写明确使用 UTF-8。
- 我知道相对路径相对于当前工作目录。
- 我使用 `with` 管理文件，并会逐行处理大文件。
- 我只捕获能具体处理的异常，不使用空 `except`。
- 我的输入循环能处理转换失败，保存时考虑中途失败风险。

## 下一章预告

下一章把不断增长的脚本拆成模块和包，并使用虚拟环境、pip 和依赖清单，让项目结构清楚、环境可重复。
