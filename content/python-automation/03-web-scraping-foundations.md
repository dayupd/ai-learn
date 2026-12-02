# 静态网页采集与合规边界

爬虫首先是授权和责任问题，其次才是解析技术。只采集你有权访问和使用的数据，遵守网站条款、robots、访问频率、隐私和版权要求，不绕过验证码、登录、付费墙或反爬措施。

## 本章目标

1. 判断采集权限、数据敏感性和使用边界。
2. 使用 Requests 与 BeautifulSoup 解析静态 HTML。
3. 使用语义选择器、相对链接转换和结构化校验。
4. 实现限速、去重、增量更新和失败记录。
5. 识别何时应改用官方 API 或浏览器自动化。

## 1. 采集前的合规清单

- 网站条款是否允许自动访问和预期用途？
- robots.txt 是否允许目标路径？它不是全部授权，但应检查并尊重。
- 是否有官方 API、数据下载或合作方式？优先使用。
- 是否包含个人信息、受版权保护的内容或商业秘密？
- 保存和再发布是否超出访问权限？
- 请求频率是否会影响网站服务？

robots 允许不等于法律授权，技术能访问也不等于可以任意使用。涉及不确定商用或个人信息时，应获得明确许可或专业法律意见。

本课程不提供绕过验证码、伪造身份、破解登录或规避反爬的步骤。

## 2. 获取与解析 HTML

```bash
python -m pip install beautifulsoup4 requests
```

```python
import requests
from bs4 import BeautifulSoup

response = requests.get(
    "https://example.com/articles",
    headers={"User-Agent": "LearningBot/1.0 (+你的联系地址)"},
    timeout=(5, 20),
)
response.raise_for_status()
soup = BeautifulSoup(response.text, "html.parser")
```

User-Agent 应真实标识你的程序，不伪装成某个用户或浏览器来绕过限制。联系地址使用你实际可用的项目地址或邮箱。

优先从响应声明和检测确认编码；不要看到乱码就随机尝试所有编码。

## 3. 选择元素

```python
cards = soup.select("article.article-card")

for card in cards:
    title_node = card.select_one("h2 a")
    time_node = card.select_one("time")
    if title_node is None or time_node is None:
        raise ValueError("页面结构变化：文章卡片缺少标题或时间")

    title = title_node.get_text(strip=True)
    url = title_node.get("href")
    published = time_node.get("datetime")
```

优先使用稳定语义结构、专用属性和数据字段。过度依赖 `div:nth-child(5)` 会在页面微调后大面积失效。

`select_one` 找不到时返回 `None`，应先检查再调用方法。`href` 可能不存在或为 `None`，需要验证。

## 4. 相对链接与 URL 安全

```python
from urllib.parse import urljoin, urlparse

absolute_url = urljoin(response.url, url)
```

使用最终响应 URL 作为基准，处理重定向后的相对链接。

限制采集域：

```python
if urlparse(absolute_url).hostname != "example.com":
    continue
```

仅检查字符串前缀可能误判恶意域名，应解析 hostname，并检查 scheme 使用允许的 `http/https`。若 URL 来自不可信输入，还要考虑内网地址和 SSRF 风险。

## 5. 去重、增量与限速

```python
seen = set()

for url in candidate_urls:
    normalized = normalize_url(url)
    if normalized in seen:
        continue
    seen.add(normalized)
```

规范化可包括移除片段 `#...`、按规则处理跟踪参数，但不要删除有业务意义的查询参数。

长期任务把已采集 ID、内容哈希和更新时间保存到数据库，不只使用内存 set。根据 `Last-Modified`、列表时间或内容哈希决定是否需要更新。

请求之间使用合理间隔，限制并发；服务器响应变慢或返回 429 时应降速或停止，而不是立刻重试轰炸。

## 6. 保存原始响应与解析版本

建议保存：

- 抓取时间、最终 URL、状态码。
- 原始 HTML 或安全的内容快照。
- 解析器版本和选择器版本。
- 解析结果及内容哈希。
- 失败原因。

这样页面结构变化后可以离线调整解析器，不必再次请求所有页面。保存内容仍需遵守许可、隐私和保留期限。

## 7. 动手任务：公开文章目录采集器

选择一个明确允许自动访问的站点或本地测试页面：

1. 记录授权依据、robots 检查结果和采集范围。
2. 只采集指定域名和栏目，不进入登录或受限区域。
3. 解析标题、规范 URL、日期和摘要，缺字段时记录而不崩溃。
4. 使用 urljoin 和 hostname 检查链接。
5. 使用持久化 ID 或内容哈希去重。
6. 限制请求速率，遇到 403、429 或持续错误停止并报告。
7. 保存原始响应和解析版本，测试页面缺节点、重复链接和相对链接。
8. 不发布或商用采集内容，除非你另有明确许可。

## 本章掌握检查

- 我把授权、条款、隐私和版权放在技术实现之前。
- 我不会绕过验证码、登录、付费墙或反爬。
- 我的解析器处理缺失节点、结构变化和相对链接。
- 我限制域名、频率和范围，遇到拒绝会停止。
- 我保存可追溯的原始响应和解析版本，而不是反复打网站。

## 下一章预告

需要真实页面交互时，下一章使用 Playwright：稳定定位、自动等待、登录状态、截图和 Trace，不用固定 sleep 碰运气。
