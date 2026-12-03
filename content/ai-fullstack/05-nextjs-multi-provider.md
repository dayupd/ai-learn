# Next.js 全栈集成与多 Provider 适配

当系统需要支持多个模型供应商或自建 vLLM，前端不应分别理解每家 SDK。通过统一的消息和事件协议，把差异留在服务端适配器，才能稳定做流式输出、错误处理和降级。

## 本章目标

1. 设计统一 ChatRequest 与流式事件协议。
2. 使用适配器封装托管 Provider 和 OpenAI 兼容服务。
3. 在 Next.js Route Handler 或 FastAPI 网关中保护密钥。
4. 处理可重试错误、主备降级和流中取消。
5. 防止 Provider 原始错误、内部地址和敏感数据泄露给客户端。

## 1. 统一请求与事件

```ts
type ChatRequest = {
  conversationId: string;
  requestId: string;
  message: string;
  modelPolicy?: "auto" | "fast" | "quality";
};

type ModelEvent =
  | { type: "delta"; text: string }
  | { type: "citation"; sourceId: string }
  | { type: "error"; code: string; message: string }
  | { type: "done"; finishReason: string };
```

`requestId` 用于追踪和取消，`conversationId` 用于权限与历史，`modelPolicy` 只表达使用策略，不能让客户端直接指定任意内部模型地址。

统一事件让前端不必关心供应商的 delta 字段、工具调用格式和 finish reason 名称。

## 2. Provider 适配器接口

```ts
interface ChatProvider {
  name: string;
  streamChat(
    input: ChatRequest,
    signal: AbortSignal,
  ): AsyncGenerator<ModelEvent>;
}
```

每个适配器负责：

- 把内部消息转换成供应商格式。
- 设置认证、超时和生成参数。
- 将供应商流事件转换成统一 `ModelEvent`。
- 将错误映射为内部错误类型。
- 响应 AbortSignal 并关闭上游流。
- 记录模型、用量和延迟，不记录密钥。

不要把供应商 SDK 对象直接返回给前端。

## 3. 服务端路由边界

```text
浏览器 → Next.js /api/chat 或 FastAPI 网关 → Provider Adapter
                                         ├── 托管模型
                                         └── 自建 vLLM
```

Next.js Route Handler 适合轻量聚合；认证配额、长任务、模型路由和复杂推理治理更适合独立 FastAPI 网关。无论选择哪种，浏览器都不直接持有生产 Provider 密钥。

请求进入时验证用户、会话所有权、消息长度和配额。CORS 不是认证，仍需服务端鉴权。

## 4. 错误分类与降级

- 参数错误、无权限：不切换模型，直接返回 4xx。
- 主 Provider 超时、部分限流或临时 5xx：可有限重试或备用 Provider。
- 流已经开始输出：切换 Provider 可能产生重复或不连续内容，应终止并明确提示重新生成，不默默拼接。
- 所有 Provider 失败：返回统一错误码和 requestId，保留用户输入。

降级前用同一评估集验证备用模型，防止质量和安全行为大幅变化。降级事件记录模型和原因，便于成本分析。

## 5. 流式响应与取消

服务端读取 Provider async stream，并向客户端写入统一事件。客户端断开时：

1. Route Handler 收到请求 abort。
2. 取消 Provider SDK 请求或 vLLM HTTP 流。
3. 停止继续写入和工具调用。
4. 记录 cancelled 状态与已产生用量。
5. 释放连接和任务资源。

只在 finally 打日志不等于取消已生效，需要在压测或开发环境中确认上游生成确实停止。

## 6. 安全和错误输出

供应商原始错误可能包含内部 URL、账号、配额、请求 ID 或敏感输入。对客户端只返回：

```json
{
  "error": {
    "code": "MODEL_TEMPORARILY_UNAVAILABLE",
    "message": "模型暂时不可用，请稍后重试",
    "requestId": "req_..."
  }
}
```

内部日志保留详细错误并脱敏。Provider 返回的文本和工具调用仍属于不可信内容，写工具需要独立权限和审批。

## 7. Vercel AI SDK 的位置

Vercel AI SDK 可提供聊天 UI 和流式协议封装，减少基础工作。但仍需理解：

- useChat 等 hook 管理的消息与请求状态。
- 后端 Provider、工具和自定义数据事件。
- 取消、错误、重试和会话切换。
- 当前使用版本的 API 与协议。

框架是减少样板，不是替代本章的协议和权限设计。

## 8. 动手任务：统一托管模型与 vLLM

1. 定义 ChatRequest 和 ModelEvent，并写事件解析测试。
2. 实现一个托管 Provider 适配器和一个 vLLM 适配器。
3. 服务端保管密钥、模型地址和生成配置。
4. 主 Provider 临时失败时有限重试并按策略降级。
5. 流已经开始时避免直接拼接两个模型输出。
6. 将 AbortSignal 传播到 Provider 和 vLLM，验证 GPU 任务停止。
7. 测试 401、429、超时、空流、断流、无权限和重复 requestId。
8. 检查客户端响应不包含内部 URL、密钥和原始供应商错误。

## 本章掌握检查

- 我的前端只使用统一消息和事件协议。
- 我在适配器中处理供应商差异，不泄露 SDK 原始对象。
- 我能区分可重试故障与业务错误，并谨慎处理流中降级。
- 我把取消传播到上游，记录真实模型与用量。
- 我的服务端边界包含认证、会话权限、配额和错误脱敏。

## 下一章预告

交互层完成后进入模型适配：SFT 数据格式、数据清洗、label mask、训练验证拆分和只计算回答部分损失。
