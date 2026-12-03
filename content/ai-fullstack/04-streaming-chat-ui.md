# AI 流式聊天：分块、追加、取消与重试

流式响应不是“文字逐渐出现”这么简单。网络分块不等于业务事件，用户可能停止、切换会话或重复发送，前后端必须共同保证状态一致。

## 本章目标

1. 使用 ReadableStream 和 TextDecoder 逐块读取响应。
2. 正确追加到当前 assistant 消息，处理跨块字符和事件边界。
3. 使用 AbortController 停止请求，并向上游传播取消。
4. 处理会话切换、重复提交、失败重试和完成状态。
5. 测试慢流、断流、空流和乱序场景。

## 1. 网络 Chunk 不等于一条消息

TCP 和浏览器流会把内容拆成任意大小的 chunk。一个汉字、一个 JSON 对象或一行 SSE 都可能跨 chunk。

`TextDecoder` 使用流式模式：

```ts
const decoder = new TextDecoder("utf-8");
const text = decoder.decode(value, { stream: true });
```

`stream: true` 会保留不完整字节，避免多字节字符被拆坏。

如果后端发送 SSE 或 JSON Lines，还要维护文本缓冲区，只在遇到完整事件边界后解析，不能对每个 chunk 直接 `JSON.parse`。

## 2. 读取并追加

```tsx
async function readAssistantStream(
  response: Response,
  onDelta: (text: string) => void,
) {
  if (!response.ok) throw new Error(`HTTP ${response.status}`);
  if (!response.body) throw new Error("响应没有流式 Body");

  const reader = response.body.getReader();
  const decoder = new TextDecoder("utf-8");

  try {
    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      if (value) onDelta(decoder.decode(value, { stream: true }));
    }
    const remaining = decoder.decode();
    if (remaining) onDelta(remaining);
  } finally {
    reader.releaseLock();
  }
}
```

这里演示纯文本流。生产若需要工具状态、错误和引用，应使用明确事件协议，并处理 `[done]`、错误事件和事件 ID。

## 3. 使用 AbortController 停止

```tsx
const controllerRef = useRef<AbortController | null>(null);

async function send(text: string) {
  controllerRef.current?.abort();
  const controller = new AbortController();
  controllerRef.current = controller;

  const response = await fetch("/api/chat", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ message: text }),
    signal: controller.signal,
  });

  await readAssistantStream(response, appendToCurrentAssistant);
}

function stop() {
  controllerRef.current?.abort();
}
```

组件卸载和会话切换也应中止当前请求。中止后捕获 AbortError，不把它显示成服务器故障；当前消息状态按设计标为“已停止”。

**前端 abort 只是发出取消信号，后端路由和 vLLM 必须继续传播取消，才能真正释放 GPU。**

## 4. 防止更新到错误会话

异步流完成时，用户可能已经切换会话。发送前保存：

```text
conversationId + assistantMessageId + requestId
```

每个 delta 更新前检查当前会话和消息 ID 是否仍匹配。旧请求返回的数据不能写入新会话。

重复点击发送时，可禁用输入、取消旧请求或使用明确队列。不要默默同时发送三条但只显示一个状态。

## 5. 失败与重试

- HTTP 非 2xx：解析安全错误码并显示。
- 网络中断：保留已生成内容，标记不完整。
- 用户主动停止：不自动重试。
- 可重试错误：提供“重试”按钮，使用新的 requestId。
- 创建型业务动作：使用幂等键，不能简单重复执行。
- 空流或永远无数据：设置超时并结束状态。

重试可以重新生成当前回答，但不应重复追加用户消息，除非用户明确重新发送。

## 6. 体验与性能

- 使用稳定消息 ID，批量合并很短时间内的 state 更新。
- 长会话可虚拟化列表，避免每次 delta 渲染所有 DOM。
- 自动滚动尊重用户阅读位置。
- 显示“正在思考/正在生成/已停止/失败”等真实状态。
- 不把每个 delta 都写入持久数据库；完成后或按检查点保存。

## 7. 动手任务：完成可停止的流式聊天

1. 使用 ReadableStream 读取后端响应，并正确处理 UTF-8 分块。
2. 只更新当前 conversationId 和 assistantMessageId。
3. 添加停止按钮，组件卸载和会话切换时取消。
4. 后端收到取消后停止读取上游并取消 vLLM 请求。
5. 处理非 2xx、断流、空流、超时和用户主动停止。
6. 重试时保留历史，不重复追加用户消息。
7. 测试一个汉字跨 chunk、会话快速切换、连续发送和慢网络。

## 本章掌握检查

- 我知道网络 chunk 不等于完整业务事件。
- 我使用流式解码，并按协议处理跨块事件。
- 我能正确中止并向上游传播取消。
- 我的流不会写入错误会话，也不会因重试重复副作用。
- 我测试了慢流、断流、空流和会话切换，而不只演示正常输出。

## 下一章预告

下一章完成 Next.js 全栈集成与多 Provider 适配：统一消息事件、服务端密钥、错误降级和主备模型切换。
