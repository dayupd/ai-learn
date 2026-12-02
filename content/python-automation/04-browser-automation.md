# Playwright：稳定定位、自动等待与登录状态

当页面必须执行 JavaScript、点击交互或上传文件时，浏览器自动化比静态 HTML 更合适。稳定性来自角色定位、自动等待和可追踪失败，不是到处加 `sleep`。

## 本章目标

1. 安装 Playwright 浏览器并创建受控浏览器上下文。
2. 使用角色、标签和测试 ID 定位元素。
3. 使用自动等待和断言，避免固定 sleep。
4. 安全处理登录状态、Cookie 和敏感信息。
5. 使用截图、视频或 Trace 诊断失败，并控制浏览器资源。

## 1. 安装与最小脚本

```bash
python -m pip install playwright
playwright install chromium
```

```python
from playwright.sync_api import sync_playwright

with sync_playwright() as playwright:
    browser = playwright.chromium.launch(headless=True)
    page = browser.new_page()
    page.goto("https://example.com")
    print(page.title())
    browser.close()
```

同步 API 适合脚本；已使用 asyncio 的项目选择异步 API，不要在同一事件中混用不当。

只在获得授权的站点自动化操作。浏览器能点击不等于可以绕过验证码或访问控制。

## 2. 稳定定位元素

优先顺序：

```python
page.get_by_role("button", name="登录")
page.get_by_label("邮箱")
page.get_by_test_id("submit-order")
```

这些定位比易变 CSS 层级更贴近用户语义。`get_by_test_id` 需要你自己或前端团队在页面提供稳定测试标识。

避免：

```python
page.locator("div > div:nth-child(3) > button")
```

除非有明确结构约束，否则页面样式变化就会失效。

多个匹配时先缩小容器：

```python
row = page.get_by_role("row").filter(has_text="订单 1001")
row.get_by_role("button", name="查看").click()
```

不要在列表页直接用模糊文本点击第一个按钮，可能操作错记录。

## 3. 自动等待与断言

```python
from playwright.sync_api import expect

page.get_by_role("button", name="保存").click()
expect(page.get_by_text("保存成功")).to_be_visible()
```

Playwright 会在限定时间内等待元素和条件。不要使用：

```python
# time.sleep(5)  # 不推荐：慢环境仍可能不够，快环境又浪费时间
```

等待具体网络响应时可使用 `expect_response`；等待导航或具体状态按官方文档选择。`networkidle` 不适合作为所有页面通用就绪条件，持续轮询和 WebSocket 会让它不可靠。

超时过短会掩盖环境问题，超时过长会延迟失败；按真实操作设置并保留失败证据。

## 4. 登录状态与凭据

```python
import os

email = os.environ["AUTOMATION_EMAIL"]
password = os.environ["AUTOMATION_PASSWORD"]
```

登录后可用 `context.storage_state(path=...)` 保存状态供后续授权任务使用，但状态文件包含敏感 Cookie：

- 不提交 Git，不分享给无关人员。
- 文件权限限制到当前用户。
- 设置过期和轮换，任务结束按策略删除。
- 不在日志、截图或 Trace 中公开密码和完整会话。
- 自动化账号使用最小权限和测试数据。

不要在生产环境用真实管理员账号做无限制试验。

## 5. 失败证据与资源清理

失败时保存：

```python
page.screenshot(path="artifacts/failure.png", full_page=True)
```

更完整可启用 Trace，并在失败后保留 trace.zip。Trace 可能包含敏感页面内容，访问和保留期限必须受控。

使用 `with sync_playwright()` 和显式 `browser.close()`，确保异常路径也释放浏览器进程。批量任务限制页面和上下文数量，避免内存耗尽。

调试时设置 `headless=False`、`slow_mo` 观察，但生产自动化保持受控无头运行。

## 6. 动手任务：内部系统日报自动化

在你拥有权限的测试系统或本地测试页面完成：

1. 使用专用测试账号登录，凭据来自环境变量。
2. 用角色、Label 或 test id 定位，不使用脆弱层级。
3. 进入报表页，选择日期，点击生成。
4. 用 `expect` 等待明确完成状态，不用固定 sleep。
5. 下载文件到临时路径，检查文件类型和大小后替换正式结果。
6. 失败时保存截图和 Trace，并限制敏感信息访问。
7. 测试错误密码、会话过期、无权限、按钮不可用、超时和重复下载。
8. 不绕过验证码；需要人工验证时应停止并通知。

## 本章掌握检查

- 我能用角色和 Label 编写稳定定位。
- 我等待具体可见、响应或下载状态，不靠固定 sleep。
- 我的登录状态文件受到权限、过期和 Git 忽略保护。
- 我的失败有截图或 Trace，但不会泄露敏感数据。
- 我只在授权范围内自动化，并确保浏览器进程被释放。

## 下一章预告

下一章让自动化长期运行：调度、任务锁、有限重试、幂等、日志和通知，避免重叠执行与失败后无人知晓。
