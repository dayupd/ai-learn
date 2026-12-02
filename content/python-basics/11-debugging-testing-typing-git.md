# 调试、pytest、类型提示与 Git

能写代码之后，必须能证明它按预期工作，并在出问题时快速定位。本章建立一套最小质量闭环：稳定复现、调试定位、测试固定行为、类型检查辅助、Git 保存历史。

## 本章目标

1. 使用断点和变量观察定位问题，理解 `breakpoint()`。
2. 用 pytest 编写正常、边界和异常测试。
3. 使用参数化、临时目录和 `pytest.raises` 提高测试质量。
4. 为函数添加类型提示，并理解运行时校验仍不可省略。
5. 使用 Git 提交小步修改，正确忽略环境和密钥文件。

## 1. 调试从稳定复现开始

记录：

- 输入数据和操作步骤。
- 期望结果与实际结果。
- 第一条异常和调用栈。
- 最近一次修改。

不能稳定复现时，先固定随机种子、时间、输入文件或外部响应，减少变化因素。

在代码中可插入：

```python
def calculate_total(items):
    total = 0
    for item in items:
        breakpoint()
        total += item["price"] * item["count"]
    return total
```

运行后进入 `pdb`，可查看变量、逐行执行和继续运行。IDE 图形断点更直观，但目的相同：看实际执行路径和状态。调试结束后删除临时断点。

不要为了修一个错误同时改五处代码；每次只改一个假设并重新验证。

## 2. 第一个 pytest 测试

```python
# operations.py
def divide(a, b):
    if b == 0:
        raise ValueError("除数不能为零")
    return a / b
```

```python
# test_operations.py
from operations import divide


def test_divide():
    assert divide(6, 3) == 2


def test_divide_by_zero():
    import pytest
    with pytest.raises(ValueError, match="除数不能为零"):
        divide(1, 0)
```

运行：

```bash
python -m pytest
```

测试函数以 `test_` 开头。`assert` 检查明确结果，`pytest.raises` 验证异常确实发生；没有异常或类型不对都会失败。

浮点比较使用 `pytest.approx`：

```python
assert divide(1, 3) == pytest.approx(0.3333333333)
```

## 3. 参数化与边界

```python
import pytest
from operations import divide


@pytest.mark.parametrize(
    "a,b,expected",
    [
        (6, 3, 2),
        (0, 5, 0),
        (-6, 3, -2),
    ],
)
def test_divide_cases(a, b, expected):
    assert divide(a, b) == expected
```

参数化让同一条规则覆盖多组数据，不复制测试函数。

边界至少考虑：空容器、单元素、最小值、最大值、重复值、非法类型和异常路径。不是测试越多越好，而是每个测试覆盖一种可能出错的行为。

## 4. 文件测试使用临时目录

pytest 的 `tmp_path` 提供独立临时路径：

```python
def test_save_and_load(tmp_path):
    path = tmp_path / "data.txt"
    path.write_text("hello", encoding="utf-8")
    assert path.read_text(encoding="utf-8") == "hello"
```

测试不要读写真实用户数据，也不要依赖测试执行顺序。每个测试应能独立运行。

## 5. 类型提示

```python
def average(values: list[float]) -> float | None:
    if not values:
        return None
    return sum(values) / len(values)
```

类型提示表达参数与返回约定，`float | None` 表示可能返回 `None`。调用者必须处理空结果。

类型提示默认不会在普通运行时强制检查：

```python
average("not a list")  # 解释器不会因提示自动替你完成所有校验
```

可使用 mypy、pyright 或编辑器检查类型；外部输入仍需运行时转换和验证。不要为了让类型检查通过就随处写 `Any` 或无意义强制转换。

## 6. Git：小步、可追踪的修改

初始化并提交：

```bash
git init
git add .
git commit -m "完成基础计算函数与测试"
```

`.gitignore` 至少包含：

```gitignore
.venv/
__pycache__/
.pytest_cache/
*.py[cod]
.env
build/
dist/
```

`.env` 可能包含数据库密码和 API Key，不能提交。若密钥曾经进入提交历史，仅从最新文件删除不够，应立刻吊销并更换，再按需要清理历史。

推荐提交节奏：完成一个可验证的小功能、测试通过、只包含相关改动。不要把“临时”“test”作为长期提交说明。

## 7. 质量工具的边界

- 测试通过：证明已覆盖场景符合预期，不证明所有场景。
- 类型检查通过：发现一类接口不一致，不证明业务正确。
- 调试器：观察当前运行，不替代回归测试。
- Git：保存版本，不等于备份远端；只有推送到安全远端才有额外副本。

这些工具组合起来，才能持续降低回归风险。

## 8. 动手任务：为计算器建立质量闭环

1. 为四则运算编写正常、边界和异常测试。
2. 用参数化覆盖正数、负数和零。
3. 为输入转换函数测试合法数字和 `ValueError`。
4. 为保存加载使用 `tmp_path`，不碰真实文件。
5. 给所有公开函数添加类型提示。
6. 添加 `.gitignore`，创建一次只包含相关代码的提交。
7. 修复一个故意制造的计算错误，先写能复现它的失败测试，再修复并确认全部通过。

## 本章掌握检查

- 我能稳定复现并使用断点查看真实变量。
- 我的测试覆盖结果、边界和异常，不依赖执行顺序。
- 我知道浮点比较、临时文件和参数化的正确工具。
- 我理解类型提示与运行时校验的区别。
- 我的 Git 历史小步清晰，虚拟环境、缓存和密钥不会入库。

## 下一章预告

下一章把代码整理成可以安装和运行的项目：使用 src 布局、pyproject.toml、命令入口、配置管理和 README，让程序真正能交付给别人。
