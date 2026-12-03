# FastAPI 推理网关：认证、流式转发与取消

前端不应直接访问内部 vLLM。FastAPI 网关负责认证、配额、统一协议、模型路由、错误和取消，让模型服务保持内部组件，也让前端不被供应商差异绑架。

## 本章目标

1. 使用 FastAPI 暴露受控聊天接口。
2. 使用异步 HTTP 客户端流式转发 vLLM 响应。
3. 在请求层执行认证、配额、输入限制和模型策略。
4. 将客户端断开传播到上游推理。
5. 实现有限重试、主备切换和统一安全错误。

## 1. 网关职责

```text
浏览器
  ↓ 用户会话 / 请求 ID
FastAPI 网关
  ├── 认证、对象权限、配额
  ├── 输入校验和协议转换
  ├── 模型路由与备用模型
  ├── Trace、用量与成本
  └── 取消与错误映射
      ↓
vLLM / 托管 Provider
```

vLLM 只负责模型推理，不承担最终用户会话和业务权限。内部模型地址、真实密钥和 GPU 拓扑不能返回给浏览器。

## 2. 请求模型

```python
from pydantic import BaseModel, Field


class ChatRequest(BaseModel):
    conversation_id: str
    request_id: str = Field(min_length=8, max_length=100)
    message: str = Field(min_length=1, max_length=8000)
    model_policy: str = "auto"
```

后端根据当前用户验证 `conversation_id`，不能只凭 ID 读取历史。`request_id` 用于 Trace、取消和重复请求识别。

`model_policy` 只允许预定义选项，实际模型名和内部地址由服务端路由表决定。

## 3. 异步流式转发骨架

```python
import httpx
from fastapi import Request
from fastapi.responses import StreamingResponse


async def proxy_stream(request: Request, payload: dict):
    timeout = httpx.Timeout(connect=5.0, read=120.0, write=20.0, pool=5.0)

    async def events():
        client = httpx.AsyncClient(timeout=timeout)
        try:
            async with client.stream(
                "POST",
                "http://vllm-internal:8000/v1/chat/completions",
                json=payload,
            ) as upstream:
                upstream.raise_for_status()
                async for chunk in upstream.aiter_bytes():
                    if await request.is_disconnected():
                        break
                    yield chunk
        finally:
            await client.aclose()

    return StreamingResponse(events(), media_type="text/event-stream")
```

示例为突出生命周期而创建 client；生产可在应用 lifespan 中复用配置正确的连接池，并在关闭时清理。流协议若不是 SSE，应使用匹配 media type 和事件解析。

客户端断开后退出生成器并关闭上游流。还要通过真实测试确认 vLLM 生成停止，而不只是 FastAPI 不再发送。

## 4. 认证、配额和路由

进入流之前完成：

- 用户认证与会话对象权限。
- 请求长度、文件大小和最大输出限制。
- 用户并发、每日 Token 和费用配额。
- 模型策略、备用模型和可用性检查。
- request_id、user_id 和模型版本写入 Trace。

模型选择只能使用服务端允许列表。用户不能通过请求指定任意 URL、任意模型文件或管理员通道。

## 5. 错误与降级

- 请求格式或权限错误：直接返回 4xx，不重试。
- 主模型连接失败、超时或临时 5xx：有限重试或备用模型。
- 已开始向客户端输出：不要直接拼接备用模型，应结束并标记可重试。
- 全部模型失败：返回安全错误码和 request_id，保存任务上下文。

备用模型也需要经过同一评估集。降级要记录实际模型、原因、Token 和成本，避免线上质量变化无人知晓。

## 6. 流式错误与连接管理

流开始后的错误不能只改 HTTP 状态码，因为响应头已发送。应通过统一错误事件或明确终止，并让前端将当前消息标记为不完整。

设置：

- 连接、读取、写入和连接池超时。
- 最大并发和队列等待时间。
- 最大输出 Token 和总执行时间。
- 客户端取消与服务端主动超时。
- 上游连接关闭和应用关闭清理。

不要在 async 路由中调用同步阻塞 requests，否则可能阻塞事件循环；使用异步客户端或明确线程池方案。

## 7. 动手任务：完成受控推理网关

1. 实现聊天请求模型、用户认证和会话权限。
2. 使用异步 HTTP 客户端流式连接内部 vLLM。
3. 添加用户并发、Token 配额和模型允许列表。
4. 将 request_id 写入完整 Trace，并记录实际模型和用量。
5. 客户端断开时关闭上游流，验证 vLLM 停止生成。
6. 主模型临时失败时有限重试或降级，流中不直接拼接备用输出。
7. 测试 401、403、429、超时、空流、断流、取消和备用模型全部失败。
8. 检查客户端错误不包含内部 URL、密钥和堆栈。

## 本章掌握检查

- 我的网关承担认证、权限、配额和模型路由，vLLM 不直接暴露。
- 我使用异步流式客户端，并正确管理连接生命周期。
- 我把取消传播到上游，并验证真实停止。
- 我区分流开始前和开始后的错误与降级。
- 我有统一错误、Trace 和成本记录，不泄露内部信息。

## 下一章预告

下一章进行系统基准测试：固定负载，测量 TTFT、TPS、P95/P99、吞吐、显存、质量和每成功任务成本。
