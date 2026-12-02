# 项目组织、安装与发布

“脚本能跑”与“项目能交付”之间还差一层：清楚的目录、可重建的依赖、统一命令入口、配置与密钥分离，以及别人能照着执行的 README。

## 本章目标

1. 使用 src 布局拆分模型、业务、存储和命令入口。
2. 用 `pyproject.toml` 描述项目并安装为可编辑包。
3. 配置命令行入口、退出码和日志。
4. 通过环境变量提供配置，保护 `.env` 和密钥。
5. 写出可复现构建、运行和测试的 README。

## 1. 推荐目录结构

```text
expense_tracker_project/
├── pyproject.toml
├── README.md
├── .gitignore
├── src/
│   └── expense_tracker/
│       ├── __init__.py
│       ├── __main__.py
│       ├── cli.py
│       ├── models.py
│       ├── services.py
│       └── storage.py
└── tests/
    ├── test_services.py
    └── test_storage.py
```

职责：

- `models.py`：dataclass 和业务数据。
- `services.py`：新增、删除、统计等核心逻辑。
- `storage.py`：文件读写与格式校验。
- `cli.py`：参数解析、输入输出和退出码。
- `__main__.py`：支持 `python -m expense_tracker`。
- `tests`：独立验证业务和存储，不通过终端菜单测所有逻辑。

src 布局要求项目先安装再导入，能更早发现“只在源码目录偶然能运行”的打包问题。

## 2. 用 `pyproject.toml` 描述项目

```toml
[build-system]
requires = ["setuptools>=68"]
build-backend = "setuptools.build_meta"

[project]
name = "expense-tracker"
version = "0.1.0"
description = "A small command-line expense tracker"
requires-python = ">=3.11"
dependencies = []

[project.optional-dependencies]
dev = ["pytest"]

[project.scripts]
expense-tracker = "expense_tracker.cli:main"

[tool.setuptools.packages.find]
where = ["src"]
```

- `[project]` 描述包名、版本、Python 要求和运行依赖。
- `dev` 是开发测试依赖，可按需安装。
- `[project.scripts]` 把命令映射到函数。
- `where = ["src"]` 让打包工具从 src 中发现包。

项目名使用连字符，Python 导入包名使用下划线，这是常见且合法的对应关系。

## 3. 可编辑安装与命令入口

在项目根目录、激活虚拟环境后执行：

```bash
python -m pip install -e ".[dev]"
```

`-e` 表示可编辑安装，修改源代码后通常不需要每次重新安装；`.[dev]` 同时安装项目与开发依赖。

安装后：

```bash
expense-tracker
python -m expense_tracker
python -m pytest
```

入口函数：

```python
# cli.py
def main() -> int:
    return 0
```

```python
# __main__.py
from .cli import main

raise SystemExit(main())
```

命令行函数返回整数退出码：0 通常表示成功，非零表示失败，便于脚本和 CI 判断。不要业务一出错就到处直接 `sys.exit`，让入口统一处理顶层异常和退出码。

## 4. 命令行参数

```python
import argparse


def build_parser():
    parser = argparse.ArgumentParser(description="命令行记账本")
    parser.add_argument("--data", default="expenses.json", help="数据文件路径")
    subparsers = parser.add_subparsers(dest="command", required=True)
    subparsers.add_parser("list", help="列出记录")
    return parser
```

菜单程序可以继续使用 `input`；自动化工具优先使用参数和子命令，便于脚本调用与测试。两者可以共享同一个业务层。

## 5. 配置与密钥

普通配置可通过命令行参数或环境变量提供：

```python
import os
from pathlib import Path

data_path = Path(os.environ.get("EXPENSE_DATA", "expenses.json"))
```

API Key、数据库密码等从环境或安全配置服务读取，不写死在代码：

```python
api_key = os.environ.get("API_KEY")
if api_key is None:
    raise RuntimeError("缺少 API_KEY 配置")
```

`.env` 只是本地配置文件，不会因文件名自动加载，也不等于加密保险库。若使用加载库，应明确加载时机；`.env` 必须忽略，仓库只提供不含真实值的 `.env.example`。

## 6. 日志与错误输出

程序入口统一配置日志，库模块使用 `logging.getLogger(__name__)`。用户结果输出到标准输出，诊断日志可输出到标准错误；这样脚本重定向结果时不会混入大量调试信息。

错误提示要告诉用户怎么恢复，例如：

```text
无法读取 expenses.json：第 3 行金额不是整数。请修正该字段后再试。
```

不要只显示“出错了”，也不要默认把内部路径和敏感配置全部暴露给终端用户。

## 7. README 的最低内容

```text
1. 项目解决什么问题
2. 支持的 Python 版本
3. 创建虚拟环境与安装命令
4. 一个可复制的最小使用示例
5. 测试命令
6. 数据文件位置与格式
7. 配置项说明
8. 已知限制与后续计划
```

验收方法：找一台干净环境，只按 README 操作。若还必须口头补充某一步，说明 README 不完整。

## 8. 发布前检查

```bash
python -m pip install -e ".[dev]"
python -m pytest
python -m expense_tracker --help
```

然后检查：

- 干净环境能够安装。
- 不依赖作者电脑上的绝对路径。
- 密钥和真实数据不在仓库。
- 所有核心测试独立通过。
- 版本号和变更说明已更新。
- 失败时退出码和提示正确。

构建 wheel、上传 PyPI 或制作安装包属于后续发布流程；当前先保证本地可安装、可测试、可复现。

## 9. 动手任务：打包笔记程序

把第 6 章笔记程序改造成可安装项目：

1. 使用 src 布局，拆分模型、业务、存储和 CLI。
2. 添加 `pyproject.toml` 与开发依赖。
3. 同时支持命令入口和 `python -m 包名`。
4. 用参数指定数据文件，默认路径不依赖作者电脑。
5. 添加至少 5 个业务或存储测试。
6. 写 README，并在新虚拟环境中按 README 完整安装和运行。
7. 故意移除一个必要声明或数据路径，观察交付问题，再修复。

## 本章掌握检查

- 我的模型、业务、存储和入口职责分离。
- 我能通过 `pyproject.toml` 安装项目和命令入口。
- 我的工具支持明确参数、退出码和日志。
- 我的密钥不进入代码或 Git，配置不依赖绝对路径。
- 别人只按 README 就能创建环境、安装、运行和测试。

## 下一章预告

最后一章把前十二章整合成命令行记账本：从数据模型、增删查改、统计和保存，到测试、命令入口和最终验收，完成公共主干的闭环。
