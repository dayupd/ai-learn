# Requests：API、认证、分页与下载

调用 API 的重点不是 `requests.get` 这一行，而是正确处理参数、认证、超时、状态码、分页和数据格式。没有超时的网络请求可能永久卡住整个自动化任务。

## 本章目标

1. 使用 `Session`、查询参数和请求头调用 API。
2. 设置连接与读取超时，检查 HTTP 状态。
3. 从环境变量读取令牌，不关闭 TLS 验证。
4. 校验 JSON 结构并处理分页、限流和空结果。
5. 使用流式下载和大小限制保存文件。

## 1. 基本请求

```python
import requests

response = requests.get(
    "https://api.example.com/products",
    params={"page": 1, "page_size": 50},
    headers={"Accept": "application/json"},
    timeout=(5, 20),
)
response.raise_for_status()
```

`params` 负责 URL 编码，不要手工拼接查询字符串。`timeout=(5, 20)` 分别限制连接和读取秒数，具体值按服务 SLA 调整。

`raise_for_status` 对 4xx/5xx 抛出 `HTTPError`。但 200 不代表返回一定是你期待的 JSON 结构，仍需解析和校验。

## 2. 使用 Session 复用连接

```python
with requests.Session() as session:
    session.headers.update({"Accept": "application/json"})
    response = session.get(
        "https://api.example.com/products/1",
        timeout=(5, 20),
    )
    response.raise_for_status()
    product = response.json()
```

Session 适合复用连接、Cookie 和默认 Header。不要在共享 Session 中无意识地保存不同用户的敏感 Cookie；多用户任务应隔离会话。

解析 JSON 时捕获 `requests.JSONDecodeError` 或相应版本支持的解析异常，并记录安全的状态码和内容类型，不打印完整敏感 Body。

## 3. 认证与 TLS

```python
import os

token = os.environ["API_TOKEN"]
session.headers["Authorization"] = f"Bearer {token}"
```

- 密钥从环境或安全配置读取。
- 日志和异常不输出完整 Authorization。
- 不设置 `verify=False` 来“解决”证书错误。
- 企业私有 CA 应配置可信 CA Bundle，而不是关闭验证。
- 令牌权限按最小范围申请，并支持轮换和吊销。

不要把真实令牌提交到 Git、写入 Notebook 输出或分享给无关人员。

## 4. JSON 结构校验

```python
data = response.json()
if not isinstance(data, dict) or not isinstance(data.get("items"), list):
    raise ValueError("API 响应缺少 items 列表")

for item in data["items"]:
    if "id" not in item or "name" not in item:
        raise ValueError("响应记录缺少必要字段")
```

对关键自动化任务，可用 Pydantic 模型进一步校验类型和范围。不要直接 `data["items"][0]`，空列表会报错。

## 5. 分页与限流

常见分页：页码、offset、游标。游标分页按响应中的 `next_cursor` 继续：

```python
def iter_items(session):
    cursor = None

    while True:
        response = session.get(
            "https://api.example.com/items",
            params={"cursor": cursor, "limit": 100} if cursor else {"limit": 100},
            timeout=(5, 20),
        )
        response.raise_for_status()
        data = response.json()
        yield from data["items"]

        next_cursor = data.get("next_cursor")
        if not next_cursor:
            break
        if next_cursor == cursor:
            raise ValueError("API 返回重复游标，停止分页")
        cursor = next_cursor
```

实际代码要防止游标重复导致死循环，并记录已处理游标。页码分页要处理最后一页和重复杂乱数据。

遇到 429 时遵守 `Retry-After` 和 API 文档，不要加快请求。重试机制在调度章节进一步实现。

## 6. 流式下载

```python
with session.get(url, stream=True, timeout=(5, 30)) as response:
    response.raise_for_status()
    with open("download.bin", "wb") as file:
        for chunk in response.iter_content(chunk_size=1024 * 1024):
            if chunk:
                file.write(chunk)
```

生产任务还要：

- 检查 Content-Type 和 Content-Length。
- 限制最大下载大小，防止无限写满磁盘。
- 写临时文件，成功后替换正式文件。
- 需要完整性时校验 SHA256。
- 不跟随到不受信任的内网地址，按风险限制重定向和 URL 来源。

## 7. 动手任务：API 数据同步器

选择一个你有权访问的公开或自有 API：

1. 使用 Session 和环境变量认证。
2. 所有请求有连接、读取超时和状态检查。
3. 校验分页响应，检测重复游标和重复记录。
4. 遇到空列表、缺字段和错误 JSON 给出明确错误。
5. 尊重 429 和分页大小限制。
6. 将结果写入临时 JSON，成功后替换正式文件。
7. 测试正常分页、最后一页、空页、重复记录、超时和 401；认证日志不得泄露令牌。

## 本章掌握检查

- 我的每个网络请求都有超时和状态检查。
- 我不会关闭 TLS 验证或把令牌写进代码与日志。
- 我不仅解析 JSON，还校验结构和必要字段。
- 我能处理分页终止、重复游标和 429。
- 我的下载有限流、大小限制、临时文件和必要完整性校验。

## 下一章预告

下一章学习静态网页采集：先确认权限与合规，再解析 HTML、处理链接和去重，不绕过验证码、登录或反爬措施。
