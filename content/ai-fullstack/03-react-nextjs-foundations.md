# React 与 Next.js：聊天界面的组件和状态

AI 页面最容易低估的是状态管理：消息、输入、加载、错误、当前会话和流式内容会同时变化。先把组件职责和状态边界设计清楚，再接模型。

## 本章目标

1. 使用 JSX、Props、State 和受控表单构建组件。
2. 区分服务端状态、客户端状态和派生状态。
3. 理解 Server Components 与 Client Components 的边界。
4. 使用 App Router 组织会话页面和 API。
5. 避免 Effect 滥用、状态不同步和密钥进入客户端。

## 1. 组件拆分

```text
ChatPage
├── ConversationSidebar
├── MessageList
│   └── MessageItem
├── ChatInput
├── StreamingIndicator
└── ErrorBanner
```

`MessageList` 只负责展示，`ChatInput` 只负责输入和提交事件，数据请求放在页面或专门 hook 中。不要把读取流、滚动、会话切换和 API Key 全塞进一个组件。

Props 传递只读数据与回调，状态放在需要共享它的最近父级，避免一开始引入复杂全局状态库。

## 2. 消息状态模型

```tsx
type Message = {
  id: string;
  role: "user" | "assistant" | "system";
  content: string;
  status: "streaming" | "done" | "error";
  createdAt: string;
};
```

每条消息需要稳定 `id`，不能用数组下标作为流式更新身份。`status` 帮助区分生成中、失败和完成；`createdAt` 用于排序和审计。

流式回复只更新当前那条 assistant 消息，避免每次收到 token 都重建整个会话列表。

## 3. 受控输入组件

```tsx
"use client";

import { FormEvent, useState } from "react";

type ChatInputProps = {
  disabled: boolean;
  onSend: (text: string) => void;
};

export function ChatInput({ disabled, onSend }: ChatInputProps) {
  const [text, setText] = useState("");

  function handleSubmit(event: FormEvent) {
    event.preventDefault();
    const cleaned = text.trim();
    if (!cleaned || disabled) return;
    onSend(cleaned);
    setText("");
  }

  return (
    <form onSubmit={handleSubmit}>
      <label htmlFor="chat-input">输入问题</label>
      <textarea id="chat-input" value={text} onChange={(e) => setText(e.target.value)} />
      <button disabled={disabled || !text.trim()} type="submit">发送</button>
    </form>
  );
}
```

输入框值由 React 状态控制，提交时校验空内容。真实项目还要限制长度、处理重复提交和敏感信息提示。

## 4. Effect 与派生状态

```tsx
const sortedMessages = [...messages].sort(
  (a, b) => a.createdAt.localeCompare(b.createdAt),
);
```

能从现有状态计算出的 `sortedMessages` 不需要额外 `useState + useEffect`。Effect 用于与外部系统同步，例如订阅、计时和手动 DOM 操作，不用于所有数据计算。

自动滚动属于 DOM 行为，可在 Effect 中处理，但要尊重用户正在查看历史消息的操作，不要每个 token 都强制拉回底部。

## 5. Server 与 Client Components

- Server Component：读取受控数据、生成服务端内容，不直接包含浏览器事件。
- Client Component：处理输入、状态、Effect、流式读取和浏览器 API。
- API Key、数据库凭据和模型内部地址只能留在服务端。

`"use client"` 不是性能优化开关，只放在确实需要客户端交互的边界。客户端包越大，加载成本越高。

## 6. App Router 与会话 URL

```text
app/
├── page.tsx
├── chat/
│   └── [conversationId]/
│       └── page.tsx
└── api/
    └── chat/
        └── route.ts
```

会话 ID 进入 URL 后，可刷新和分享，但后端必须验证会话归属，不能因为知道 ID 就能读取别人的消息。URL 中不要放敏感问题全文和密钥。

## 7. 动手任务：聊天页面骨架

1. 实现 MessageList、MessageItem、ChatInput 和 ErrorBanner。
2. 为消息定义稳定 ID、角色、内容和状态。
3. 使用受控输入，支持 Enter 发送和 Shift+Enter 换行。
4. 实现会话列表与当前会话 URL，刷新后状态符合设计。
5. 用派生计算完成排序，不滥用 Effect。
6. 自动滚动时尊重用户向上阅读，提供“回到底部”按钮。
7. 检查键盘、Label、焦点和错误提示等基本可访问性。

## 本章掌握检查

- 我的组件职责单一，消息有稳定身份和状态。
- 我区分输入状态、服务端状态和派生状态。
- 我不用 Effect 重复保存可直接计算的数据。
- 我只在交互边界使用 Client Component，密钥不进入浏览器。
- 我能处理会话 URL、刷新和资源权限，而不是只做静态外观。

## 下一章预告

下一章接入流式响应：ReadableStream、分块解码、消息追加、AbortController、停止生成和失败重试。
