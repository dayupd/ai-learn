# 除了温度，还有两个旋钮：top_p 和 max_tokens

上一章说了温度。实际调模型时，还有两个参数每天都在用。

## max_tokens：给回答设个上限

它限制的是**这次最多生成多少 token**，不是"模型能力上限"。

```ts
const response = await fetch("https://api.deepseek.com/chat/completions", {
  method: "POST",
  headers: { "Content-Type": "application/json", Authorization: `Bearer ${key}` },
  body: JSON.stringify({
    model: "deepseek-chat",
    messages: [{ role: "user", content: "用一句话解释什么是 token" }],
    max_tokens: 200,   // 超过 200 就会被硬生生截断
    temperature: 0.3,
  }),
});
```

三个必须知道的后果：

1. **截断不会报错**，你只会拿到一句没写完的话
2. **它占上下文窗口额度**（输入 + 输出 ≤ 窗口）
3. **不设或设太大**，模型可能啰嗦到七八百 token，成本翻倍

> 经验：给"确定要短"的任务设上限（分类、改写 100、摘要 300），
> 需要长文（讲透一个概念）时才放开到 1000 以上。

## top_p：另一种控制随机的方式

`top_p = 0.9` 的意思是：只从"累计概率加起来到 90%"的那些候选词里挑。

| 参数 | 作用 | 什么时候用 |
|---|---|---|
| `temperature` | 整体缩放概率分布 | 调风格忽冷忽热 |
| `top_p` | 砍掉尾部低概率候选 | 想让输出"正常但不呆板" |

**官方建议只调一个**，不要两个一起拧。默认只动温度就够了。

## 常见误解

**「max_tokens 设小了，模型会答得更简洁」** —— 大多数模型是被"截断"，不是"压缩"。想要简洁要在提示词里要求，而不是靠截短。

**「top_p 越高越聪明」** —— 它只影响候选范围，和知识量无关。
