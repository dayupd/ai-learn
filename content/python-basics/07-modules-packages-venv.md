# 模块、包、pip 与虚拟环境

单个脚本变大后，需要按职责拆分；安装第三方库后，需要隔离项目环境。模块和虚拟环境解决的是不同问题：前者组织代码，后者隔离依赖。

## 本章目标

1. 创建并导入自己的模块，理解模块导入会执行顶层代码。
2. 使用 `if __name__ == "__main__"` 分离库功能与程序入口。
3. 组织简单包，避免循环导入和标准库同名文件。
4. 为项目创建虚拟环境并安装依赖。
5. 记录和重建依赖，而不是复制整个虚拟环境目录。

## 1. 模块就是一个可导入的 Python 文件

```python
# calculator.py
def add(a, b):
    return a + b
```

```python
# main.py
from calculator import add

print(add(2, 3))
```

运行 `main.py` 时，Python 会在模块搜索路径中寻找 `calculator.py`。同目录是最简单的情况，不要依赖手工把项目目录永久加入系统路径。

也可以使用：

```python
import calculator

calculator.add(2, 3)
```

`import calculator` 保留命名空间，适合模块提供多个功能；`from calculator import add` 更简短，但不要 `from module import *`，它会让名字来源难以追踪。

## 2. 导入会执行模块顶层代码

```python
# calculator.py
print("模块被导入")

def add(a, b):
    return a + b
```

其他文件导入它时，打印也会执行。模块顶层应主要放常量、函数和类定义，避免读取输入、启动服务或写文件。

## 3. 主程序入口保护

```python
# calculator.py
def add(a, b):
    return a + b

if __name__ == "__main__":
    print(add(2, 3))
```

直接运行 `calculator.py` 时，`__name__` 是 `"__main__"`，示例代码执行；被其他模块导入时则不是，因此不会执行这段演示。

主项目通常使用 `main()`：

```python
def main():
    print("程序启动")

if __name__ == "__main__":
    main()
```

这样既方便导入测试，也让入口清晰。

## 4. 包：按目录组织模块

```text
my_project/
├── main.py
├── requirements.txt
└── shop/
    ├── __init__.py
    ├── models.py
    └── services.py
```

导入：

```python
from shop.services import create_order
```

`__init__.py` 可用于把目录标识为常规包，初学时保持为空即可。不要在所有模块之间随意互相导入；若 A 导入 B、B 又导入 A，可能形成循环导入。

常见解法：把共同数据结构移到更底层的 `models.py`，让依赖方向保持单向。

### 避免文件名遮蔽标准库

不要把练习文件命名为 `random.py`、`json.py`、`email.py`。导入时可能优先加载你自己的文件，产生看似莫名其妙的标准库错误。

## 5. 为项目创建虚拟环境

在项目目录执行。

Windows CMD：

```bat
py -m venv .venv
.venv\Scripts\activate
```

macOS / Linux：

```bash
python3 -m venv .venv
source .venv/bin/activate
```

激活后终端通常出现 `(.venv)`。检查当前解释器：

```bash
python -c "import sys; print(sys.executable)"
```

确认路径指向项目的 `.venv`。不要只凭终端提示猜测。

Windows PowerShell 可能因执行策略阻止激活脚本。不要为了省事直接关闭所有安全策略；可以使用 CMD，或在理解影响后按官方说明调整当前用户策略。

## 6. 安装并记录依赖

激活环境后：

```bash
python -m pip install --upgrade pip
python -m pip install pytest
python -m pip freeze > requirements.txt
```

使用 `python -m pip` 能明确让 pip 对应当前 Python 环境。

`pip freeze` 会记录环境中全部包及版本，适合简单项目复现。依赖很多时可维护直接依赖并使用锁文件工具，不必在入门阶段引入复杂依赖体系。

重建环境：

```bash
python -m pip install -r requirements.txt
```

`.venv` 不应提交 Git。它体积大且平台相关；提交依赖清单和代码即可。

## 7. 动手任务：模块化计算器

创建：

```text
calculator_project/
├── main.py
├── requirements.txt
└── calculator/
    ├── __init__.py
    ├── operations.py
    └── input_utils.py
```

要求：

1. 四则运算放 `operations.py`。
2. 数字输入和重试放 `input_utils.py`。
3. `main.py` 只调用函数，不定义所有业务。
4. 给主入口加 `__name__` 保护。
5. 创建虚拟环境并确认 `sys.executable`。
6. 安装 pytest，生成 `requirements.txt`，删除并重建环境后按清单恢复。
7. 确认 `.venv` 已被 `.gitignore` 忽略。

## 本章掌握检查

- 我知道导入会执行顶层代码，并使用主入口保护。
- 我能区分模块、包和虚拟环境。
- 我能通过 `sys.executable` 验证当前解释器。
- 我使用 `python -m pip` 管理当前环境的依赖。
- 我不提交 `.venv`，也不使用 `import *` 或标准库同名文件名。

## 下一章预告

下一章学习类、对象和 dataclass，用数据模型表示联系人、账单等实体，并理解何时类比字典更有价值、何时简单函数已经足够。
