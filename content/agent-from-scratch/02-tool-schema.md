# 工具的定义长什么样

一个「工具」对模型来说，就是一段结构化的说明：

```ts
const tools = [
  {
    name: "get_weather",
    description: "查询某个城市当前的天气",
    parameters: {
      type: "object",
      properties: {
        city: { type: "string", description: "城市名，用中文" },
        unit: { type: "string", enum: ["celsius", "fahrenheit"] },
      },
      required: ["city"],
    },
  },
];
```

## 三个决定成败的细节

1. **description 是写给模型看的**，不是写给人看的。要写「什么时候用」，而不是「这个函数做了什么」
2. **参数越少越好**。每多一个参数，模型填错的概率就上升
3. **返回值也要可读**。返回一整坨 JSON，模型会抓不住重点

## 常见误解

**「工具越多越好」** —— 工具超过 10 个之后，模型选错的概率明显上升。宁可拆成多个 Agent，也不要给一个 Agent 塞 30 个工具。
