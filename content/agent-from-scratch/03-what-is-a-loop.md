# 所谓 Agent，就是一个受控循环

去掉框架包装，Agent 的核心是：模型根据当前状态决定“回答”还是“调用工具”，程序执行工具并把结果写回状态，然后再次决策。真正困难的不是写出 `while`，而是让它在错误、超时和重复动作面前仍能停止。

## 本章目标

1. 完整理解观察、决策、行动和状态更新。
2. 亲手实现不依赖框架的单 Agent 循环。
3. 区分模型请求、程序执行和最终结果。
4. 加入最大步数、工具注册和异常处理。
5. 用可保存的执行轨迹解释每一步，而不是只打印最终回答。

## 1. 最小循环

```text
while 没有最终答案:
    1. 把任务、当前状态和可用工具交给模型
    2. 模型返回最终回答，或一个工具调用请求
    3. 若是工具调用：校验 → 执行 → 把结果写回状态
    4. 若达到停止条件：返回、降级或请求人工介入
```

模型并不直接访问工具。模型只输出结构化请求，真实执行由你的 Python 程序完成。

## 2. 先定义内部协议

```python
from typing import Literal

from pydantic import BaseModel


class ToolCall(BaseModel):
    name: str
    arguments: dict


class ModelReply(BaseModel):
    kind: Literal["final", "tool_call"]
    final_text: str | None = None
    tool_call: ToolCall | None = None
```

模型适配器返回 `ModelReply`，业务层只处理这个统一协议。工具列表也应通过内部 Schema 暴露给模型，避免每次手写不一致 JSON。

## 3. 工具由注册表管理

```python
from dataclasses import dataclass
from typing import Callable


@dataclass(frozen=True)
class ToolResult:
    ok: bool
    content: str


Tool = Callable[[dict], ToolResult]


def get_weather(arguments: dict) -> ToolResult:
    city = arguments.get("city")
    if not isinstance(city, str) or not city.strip():
        return ToolResult(ok=False, content="city 必须是非空字符串")
    return ToolResult(ok=True, content=f"{city}：晴，25°C（模拟数据）")


TOOLS: dict[str, Tool] = {
    "get_weather": get_weather,
}
```

真实项目还应在调用前使用 Pydantic Schema 校验，而不是只依赖 `dict.get`。这里用模拟数据是为了先看清循环，不引入外部 API。

## 4. 一个可运行的循环骨架

```python
def run_agent(model_client, goal: str, max_steps: int = 8) -> str:
    messages = [{"role": "user", "content": goal}]
    trace = []

    for step in range(1, max_steps + 1):
        reply: ModelReply = model_client.complete(messages)
        trace.append({"step": step, "reply": reply.model_dump()})

        if reply.kind == "final" and reply.final_text:
            return reply.final_text

        call = reply.tool_call
        if call is None:
            return "模型没有提供有效回答或工具调用，任务停止。"

        tool = TOOLS.get(call.name)
        if tool is None:
            result = ToolResult(ok=False, content=f"未知工具：{call.name}")
        else:
            try:
                result = tool(call.arguments)
            except Exception as error:
                result = ToolResult(ok=False, content=f"工具执行异常：{type(error).__name__}")

        trace.append({"tool": call.name, "result": result.model_dump()})
        messages.append({
            "role": "tool",
            "name": call.name,
            "content": result.content,
        })

    return "已达到最大步数，任务停止并转人工处理。"
```

这段代码已经具备：最终回答、工具执行、错误回写、最大步数和轨迹。生产版本还要加入参数 Schema、权限、预算、超时、持久状态和更细致的消息协议。

## 5. 为什么要把工具错误写回模型

工具失败不等于整个任务立即失败。例如城市为空、API 超时或没有结果，模型可能修正参数或换工具。

但错误内容应是安全、可行动的摘要：

```text
参数错误：city 不能为空，请提供中文城市名。
```

不要回传堆栈、SQL、密钥或整份内部响应。若错误属于权限拒绝或危险操作，应直接停止，而不是让模型继续尝试绕过。

## 6. 循环为什么会失控

- 模型反复选择同一个搜索工具。
- 工具始终返回空结果，模型不断换关键词。
- 每次回答都缺少最终结论，只继续调用工具。
- 工具异常被吞掉，模型以为没有错误。
- 没有步数、时间、Token 和费用上限。

因此循环必须有最大步数和预算，后面还会加入重复动作检测、结构化状态与持久恢复。

## 7. 动手任务：完成命令行单 Agent

1. 使用统一模型客户端和工具注册表。
2. 实现至少两个工具：一个查询工具、一个计算工具。
3. 支持最终回答、工具调用、未知工具和工具异常。
4. 将每一步请求与结果保存为结构化 JSON Trace。
5. 设置最大 8 步，并记录实际停止原因。
6. 测试直接回答、连续两次工具调用、未知工具、错误参数、工具超时和达到上限。
7. 写一个“模型反复调用同一工具”的模拟响应，观察当前实现的问题，为下一章改造做准备。

## 本章掌握检查

- 我能从代码中指出模型决策和工具执行的边界。
- 我的循环同时支持最终回答和工具结果回写。
- 我不会把工具异常吞掉或把内部堆栈发给模型。
- 我的 Agent 有最大步数和明确停止原因。
- 我能通过 Trace 解释一次任务，而不是只展示最终文本。

## 下一章预告

循环能跑后，下一章重点设计好工具：Schema、最小参数、返回结构、错误分类、超时、幂等和权限，让模型更容易选对、程序更敢执行。
