# 标准库实战：时间、JSON、CSV、正则与日志

Python 的优势之一是“自带电池”。本章不追求列完标准库，而是完成一条常见数据链：读取 CSV → 解析和校验 → 统计 → 输出 JSON，同时记录时间并写日志。

## 本章目标

1. 使用 `datetime` 处理日期时间，并区分本地时间与带时区时间。
2. 使用 `json` 保存结构化数据，理解它支持的类型边界。
3. 使用 `csv.DictReader` / `DictWriter` 处理表格文本。
4. 使用 `re` 做适度文本匹配，使用 `Counter` 做计数。
5. 使用 `logging` 记录级别和上下文，而不是所有地方都 `print`。

## 1. 日期与时间

```python
from datetime import date, datetime, timezone

today = date.today()
print(today.isoformat())

now_utc = datetime.now(timezone.utc)
print(now_utc.isoformat())
```

`date.isoformat()` 产生 `YYYY-MM-DD`，适合保存和按字典序比较合法日期。

`datetime.now()` 不带时区时得到本地朴素时间；跨机器或跨时区服务应优先保存带时区时间，常使用 UTC。不要只用字符串拼接猜时间格式。

解析：

```python
parsed = date.fromisoformat("2026-12-02")
```

非法日期会抛出 `ValueError`，应在输入层处理。时区换算使用 `astimezone`，时间差使用 `timedelta`。

## 2. JSON：结构化数据交换

```python
import json

record = {"name": "小明", "score": 90, "passed": True}
text = json.dumps(record, ensure_ascii=False, indent=2)
print(text)

restored = json.loads(text)
```

写入文件：

```python
from pathlib import Path

path = Path("record.json")
path.write_text(
    json.dumps(record, ensure_ascii=False, indent=2),
    encoding="utf-8",
)
```

JSON 常见支持类型是对象、数组、字符串、数字、布尔和 null，对应 Python 的字典、列表、字符串、数字、布尔和 `None`。

`datetime`、`Path`、dataclass 实例和集合不能直接默认序列化，需要显式转换。例如日期调用 `isoformat()`，集合可转换为列表，但要确认顺序要求。

`json.loads` 解析的是数据，不应把不可信内容当成 Python 代码执行；绝对不要用 `eval` 代替 JSON 解析。

## 3. CSV：按表格记录读写

```python
import csv

with open("sales.csv", "r", encoding="utf-8", newline="") as file:
    reader = csv.DictReader(file)
    for row in reader:
        print(row["product"], row["amount"])
```

写入：

```python
with open("result.csv", "w", encoding="utf-8", newline="") as file:
    writer = csv.DictWriter(file, fieldnames=["product", "total"])
    writer.writeheader()
    writer.writerow({"product": "book", "total": 120})
```

`newline=""` 是 csv 模块推荐用法，避免不同平台换行被重复处理。csv 模块会处理字段中的逗号和引号，不要自己用 `line.split(",")` 写不完整解析器。

读取后每个字段仍是字符串，数量和金额需要显式转换与校验。

## 4. 正则表达式：用于明确文本模式

```python
import re

text = "联系：test@example.com"
match = re.search(r"[\w.+-]+@[\w.-]+\.[A-Za-z]{2,}", text)
if match:
    print(match.group())
```

`r"..."` 是原始字符串，减少反斜杠转义。常用方法：

- `re.search`：寻找第一处匹配。
- `re.fullmatch`：要求整个字符串匹配。
- `re.findall`：返回全部匹配。
- `re.sub`：替换匹配内容。

正则不适合解析嵌套结构、完整 HTML 或复杂语言。邮箱等真实业务校验也不应只靠一条“万能正则”，格式检查与发送验证邮件是不同层次。

## 5. Counter 与 defaultdict

```python
from collections import Counter

words = ["python", "data", "python"]
counts = Counter(words)
print(counts["python"])       # 2
print(counts.most_common(1))
```

`Counter` 适合词频、分类次数和最高频项目。若只需要嵌套默认值，可考虑 `defaultdict`，但普通字典加 `setdefault` 或显式分支有时更直观。

## 6. 日志而不是全部 print

```python
import logging

logging.basicConfig(
    level=logging.INFO,
    format="%(asctime)s %(levelname)s %(name)s: %(message)s",
)
logger = logging.getLogger(__name__)

logger.info("开始处理")
logger.warning("配置缺失，使用默认值")
logger.error("处理失败：%s", "sales.csv")
```

常用级别：DEBUG、INFO、WARNING、ERROR、CRITICAL。库模块只创建 logger，不重复 `basicConfig`；由程序入口统一配置，避免导入时覆盖调用者日志设置。

记录异常时：

```python
try:
    process()
except Exception:
    logger.exception("处理销售文件失败")
    raise
```

`logger.exception` 会附带异常栈。这里故意重新抛出，因为当前层只记录、不能恢复；不要记录后静默吞掉。

## 7. 综合示例：销售汇总

输入 `sales.csv`，包含 `category,amount_cents`：

```python
import csv
import json
from collections import Counter
from pathlib import Path


def summarize(path: Path) -> dict[str, int]:
    totals = Counter()
    with path.open("r", encoding="utf-8", newline="") as file:
        for line_number, row in enumerate(csv.DictReader(file), start=2):
            try:
                category = row["category"].strip()
                amount = int(row["amount_cents"])
                if not category:
                    raise ValueError("分类不能为空")
                if amount < 0:
                    raise ValueError("金额不能为负")
            except (AttributeError, KeyError, TypeError, ValueError) as error:
                raise ValueError(f"第 {line_number} 行数据无效") from error
            totals[category] += amount
    return dict(totals)


output = json.dumps(summarize(Path("sales.csv")), ensure_ascii=False, indent=2)
print(output)
```

`raise ... from error` 保留原始异常链，同时给出对业务更有用的行号。金额继续以整数分累计。

## 8. 动手任务：销售报告生成器

完成一个命令行工具：

1. 读取包含日期、分类、金额分的 CSV。
2. 校验日期使用 `date.fromisoformat`，金额使用整数。
3. 输出各分类合计、记录数和最高金额记录。
4. 将报告保存为 UTF-8 JSON。
5. 使用日志记录输入路径、记录数和错误行号。
6. 测试空文件、缺列、非法日期、负金额、含逗号字段和中文内容。

## 本章掌握检查

- 我能区分日期字符串、日期对象和带时区时间。
- 我不用 `eval` 解析 JSON，并知道 dataclass 等需要显式转换。
- 我使用 csv 模块处理转义，而不是简单按逗号切分。
- 我能用正则处理适度文本模式，也知道它不适合完整 HTML。
- 我的日志带级别和上下文，记录异常后不会无意吞掉错误。

## 下一章预告

下一章建立质量保障：用调试器观察状态，用 pytest 固定行为，用类型提示发现误用，再用 Git 保存可追踪的修改历史。
