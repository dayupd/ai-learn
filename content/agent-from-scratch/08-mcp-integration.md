# MCP：标准化接入工具与资源

MCP（Model Context Protocol）为 Agent 与外部工具、数据源提供标准化接口。它解决“怎样发现和调用能力”，不自动解决模型选择、业务授权和任务可靠性。接入 MCP 后，工具层的安全要求一条也不会少。

## 本章目标

1. 理解 MCP Host、Client、Server 及 Tools/Resources 等能力。
2. 把 MCP 工具适配成 Agent 内部工具定义。
3. 处理输入输出 Schema、超时、错误和版本兼容。
4. 设计认证、最小权限、用户同意和审计。
5. 识别不可信 Server、工具描述和返回内容带来的风险。

## 1. MCP 在架构中的位置

```text
Agent / Host
   ↓ 内部统一工具协议
MCP Client
   ↓ 标准协议
MCP Server → 文件、数据库、API、业务系统
```

Host 是你的 Agent 应用，Client 负责协议通信，Server 暴露工具或资源。模型不直接和 Server 对话，仍由 Host 决定何时调用、是否批准和怎样处理结果。

MCP 不是模型协议，也不是 Agent 间协作协议。它主要连接模型应用与外部能力；A2A 等其他协议解决不同边界的问题。

## 2. Tools 与 Resources

- Tools：可执行动作，例如查询库存、创建工单。
- Resources：可读取的数据，例如文档、记录或配置。
- Prompts：服务端可提供的复用提示模板，是否采用由 Host 审查。

工具列表和描述可能动态变化，Host 应在适当时间刷新并记录版本，不要把某次发现的工具列表当成永久事实。

## 3. 适配为内部工具定义

```python
import asyncio
from typing import Any


async def call_mcp_tool(client, name: str, arguments: dict[str, Any]):
    try:
        result = await asyncio.wait_for(
            client.call_tool(name, arguments=arguments),
            timeout=15,
        )
    except TimeoutError:
        return {
            "ok": False,
            "code": "MCP_TIMEOUT",
            "message": "MCP 工具调用超时",
            "retryable": True,
        }

    return {
        "ok": True,
        "code": "OK",
        "data": result,
    }
```

真实实现还要把结果转换成内部 `ToolResult`，按 MCP 的错误分类处理协议错误与工具执行错误，并用内部输出 Schema 校验数据。

不要把 Server 返回的整个对象直接序列化给模型；先裁剪、验证和脱敏。

## 4. Schema 与错误处理

输入应同时经过：

1. Agent 内部 Pydantic 校验。
2. MCP 客户端必要的协议校验。
3. Server 端的再次校验。

Server 不能信任 Host 已校验，Host 也不能信任 Server 一定正确。两端都需要边界。

可修正的参数错误可返回给模型；协议不支持、认证失败和权限拒绝应停止或走配置修复，不能盲目重试。网络临时故障可有限退避，但写操作必须有幂等保护。

## 5. 认证、同意与最小权限

- STDIO 与 HTTP 部署的凭据获取方式不同，按所选 MCP 版本和传输规范实现。
- HTTP 服务使用正式授权机制，不把长期高权限 Token 塞进工具参数。
- 首次接入 Server 时审核来源、代码、权限和数据去向。
- 调用敏感工具前展示参数并获得用户批准。
- 按用户和资源限制权限，不能因为工具“可发现”就默认“可调用”。
- 记录 Server、工具、参数摘要、审批和结果，供审计。

协议提供能力，不代表协议自动替你的应用完成所有同意与安全控制。

## 6. 不可信描述与返回内容

工具描述可能夸大能力或夹带指令，返回内容也可能包含提示注入。Host 应：

- 对 Server 和工具建立信任分级。
- 审核高风险工具，而不是自动暴露全部能力。
- 把描述和结果都视为不可信输入。
- 限制返回大小、类型和可访问资源。
- 对代码执行、文件写入和外发数据采用默认拒绝。

MCP 规范化不能证明第三方 Server 是安全的。

## 7. 版本与运维

记录协议版本、SDK 版本、Server 版本、工具 Schema 和能力清单。升级前用契约测试验证：

- 工具发现和调用。
- 必需参数与可选参数。
- 错误类型和超时。
- 大结果、空结果和非法结果。
- 认证过期和服务重启。
- 写操作重复执行与恢复。

生产部署还要考虑进程生命周期、并发、日志、限流和故障隔离。

## 8. 动手任务：把一个业务工具接入 MCP

1. 将现有查询工具封装为 MCP Server，定义清晰输入输出 Schema。
2. 在 Agent 中通过 MCP Client 发现并调用工具。
3. 适配为内部 `ToolDefinition`，保留统一错误类型。
4. 为调用设置 15 秒超时和必要重试。
5. 对写工具增加人工批准和业务幂等键。
6. 测试未知工具、错误参数、Server 超时、非法返回、认证过期和版本变化。
7. 构造含恶意指令的工具描述与返回，验证不会改变 Agent 权限。

## 本章掌握检查

- 我能区分 Host、Client、Server 和模型各自职责。
- 我知道 MCP 标准化接入，不等于自动完成授权和可靠性。
- 我在 Host 与 Server 两侧都校验输入输出。
- 我不信任未审查的工具描述和返回内容。
- 我记录协议、SDK、Server 和 Schema 版本，并有契约测试。

## 下一章预告

下一章用 LangChain 的 `create_agent` 重建手写 Agent，学习标准抽象、结构化输出和中间件，并比较它与手写循环、LangGraph 的边界。
