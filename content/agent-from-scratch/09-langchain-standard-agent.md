# LangChain 标准 Agent：从手写循环到生产抽象

LangChain 1.x 的 `create_agent` 用标准接口实现工具调用 Agent，并构建在 LangGraph 运行时之上。它的价值是减少重复工程代码，同时保留结构化输出、中间件和持久化等扩展点。

## 本章目标

1. 使用 `create_agent` 重建前面的工具调用 Agent。
2. 理解模型、工具、系统提示和结构化输出的标准接口。
3. 使用中间件加入摘要、重试、人工审批和敏感信息处理。
4. 理解 Checkpointer、Store 与 LangGraph 的关系。
5. 比较手写、LangChain 和 LangGraph 的代码量与可控性，避免旧版 API 混用。

## 1. `create_agent` 做了什么

它内部仍然执行你手写过的循环：

```text
模型节点 → 如果有工具调用 → 工具节点 → 回到模型节点
                        ↓
                  没有工具调用则结束
```

区别是框架已经处理消息状态、图执行、流式输出和持久化扩展。你仍负责工具、权限、Schema、评估和停止策略。

## 2. 最小实现

```python
from langchain.agents import create_agent


def get_weather(city: str) -> str:
    """查询指定城市的天气，使用模拟数据。"""
    if not city.strip():
        raise ValueError("city 不能为空")
    return f"{city}：晴，25°C（模拟数据）"


agent = create_agent(
    model=model,
    tools=[get_weather],
    system_prompt="你是天气助手，需要查询时调用工具，不确定就明说。",
)

result = agent.invoke({
    "messages": [{"role": "user", "content": "北京天气怎么样？"}]
})
```

`model` 由你选择的 LangChain 模型集成创建。真实项目要固定 LangChain、集成包和模型版本，并使用正式配置，不要照搬教程中的模型名。

`result` 包含消息状态，业务层应检查最终消息和工具轨迹，而不是只打印整个对象。

## 3. 工具仍然需要工程化

LangChain 会把带类型和 docstring 的函数转成工具，但这不替代你在第 4 章做的输入校验、权限、超时和错误分类。

工具函数应：

- 写清何时使用，参数保持最小。
- 对输入和外部返回再次校验。
- 不执行未批准的高风险动作。
- 返回紧凑、可读、脱敏结果。
- 将可恢复错误与权限拒绝区分。

框架不会自动理解你的业务权限。

## 4. 结构化输出

`create_agent` 支持通过 `response_format` 等机制生成结构化结果，可结合 Pydantic 模型或相应策略：

```python
from pydantic import BaseModel


class ResearchResult(BaseModel):
    summary: str
    source_ids: list[str]
    missing_information: list[str]
```

实际创建时根据所用模型能力和当前文档选择 `ToolStrategy` 或 `ProviderStrategy`。业务层仍需 `model_validate` 校验，不能因为框架提供了结构化能力就跳过。

## 5. 中间件：在标准循环中插入控制

中间件适合：

- 历史摘要与上下文控制。
- 模型或工具失败重试。
- 人工审批危险工具。
- PII 脱敏与安全护栏。
- 动态选择模型或工具。
- 记录调用和修改状态。

例如人工审批可针对具体工具配置：

```python
from langchain.agents.middleware import HumanInTheLoopMiddleware

approval = HumanInTheLoopMiddleware(
    interrupt_on={"create_ticket": True}
)
```

将 `approval` 加入 `create_agent` 的 `middleware` 列表后，创建工单可暂停等待审批。恢复时需要相应的 LangGraph 状态和持久化配置，不能只加一行就以为流程完整。

中间件执行顺序会影响行为，例如先脱敏再记录与先记录再脱敏可能产生不同安全结果，应通过测试确认。

## 6. Checkpointer、Store 与图运行时

- Checkpointer：保存某个线程的状态，支持会话连续、故障恢复和人工介入。
- Store：保存跨线程的长期数据，例如用户偏好或业务知识。
- 因为 `create_agent` 基于 LangGraph，得到的是可组合的图，可在需要时嵌入更复杂的 StateGraph。

内存检查点适合开发，生产要使用持久化实现并设计保留期限、用户隔离和敏感数据保护。

## 7. 三种实现怎样选择

| 方案 | 优势 | 代价 |
|---|---|---|
| 手写循环 | 原理清晰、完全控制 | 状态、流式、恢复都要自己写 |
| LangChain | 快速实现标准 Agent，中间件丰富 | 抽象隐藏细节，需理解框架行为 |
| LangGraph | 精细状态图、复杂分支、长任务 | 图模型和状态设计成本更高 |

不要根据“是否流行”选择。标准 Agent 优先 LangChain；复杂流程下沉 LangGraph；学习和特殊协议可保留手写实现。

## 8. 动手任务：同一 Agent 的两种实现

1. 用 `create_agent` 重建第 3 章单 Agent，保持工具与模型配置一致。
2. 添加结构化输出和任务结果校验。
3. 使用中间件加入摘要和创建工单人工审批。
4. 配置检查点，验证中断恢复。
5. 保存完整工具轨迹和模型使用统计。
6. 用同一批测试比较手写版与 LangChain 版的成功率、延迟、代码量和调试便利性。
7. 记录一个框架行为不符合预期的案例，并通过源码、文档或下沉 LangGraph 解决。

课程只使用现代 `create_agent`，不混用旧版 `AgentExecutor`、`initialize_agent` 等历史接口。

## 本章掌握检查

- 我能说出 `create_agent` 内部仍是模型—工具循环。
- 我知道框架不会自动完成业务授权和工具校验。
- 我能用中间件加入摘要、审批等横切能力。
- 我区分 Checkpointer 和 Store，并理解生产持久化要求。
- 我能根据控制需求在手写、LangChain 和 LangGraph 之间选择。

## 下一章预告

下一章下沉到 LangGraph：显式节点、条件边、状态图、检查点和 `interrupt`，实现可恢复的审批与复杂分支。
