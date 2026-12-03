# LangGraph：状态图、条件分支与人工介入

当标准 Agent 循环无法满足复杂流程时，需要显式描述状态和节点。LangGraph 把 Agent 组织成图：每个节点完成一类工作，边决定下一步，检查点保存状态，使分支、暂停和恢复可控制。

## 本章目标

1. 使用 TypedDict 定义图状态，区分节点输入与输出。
2. 使用节点、条件边和子图表达确定性流程。
3. 使用 Checkpointer 和 thread_id 保存与恢复状态。
4. 使用 `interrupt` 和 `Command` 实现人工审批。
5. 理解恢复时的重放与副作用隔离，避免重复执行。

## 1. 从循环到状态图

手写循环把“模型、工具、停止条件”放在一个函数里；状态图把它们拆成显式节点：

```text
START → 理解任务 → 模型决策 → 条件判断
                         ↓          ↓
                       回答        工具执行
                                    ↓
                                回到模型决策
```

如果还需要“检索后必须核查”“危险工具前审批”，可以直接增加节点和条件边，而不是在一个循环里堆大量 `if`。

## 2. 定义图状态

```python
from typing import TypedDict


class AgentGraphState(TypedDict, total=False):
    goal: str
    messages: list[dict]
    pending_steps: list[str]
    facts: list[str]
    draft_action: dict
    approved: bool
    stop_reason: str
```

`total=False` 表示节点可只返回部分更新。状态字段应是可序列化、可解释的数据，不要把数据库连接、模型客户端或不可序列化对象放进图状态。

长期配置和依赖通过运行时上下文或依赖注入提供，不随每个 checkpoint 复制。

## 3. 节点与条件边

```python
from langgraph.graph import END, START, StateGraph


def plan_node(state: AgentGraphState):
    # 调用模型或确定性代码，返回需要更新的字段
    return {"pending_steps": ["collect", "verify", "answer"]}


def route_after_model(state: AgentGraphState):
    if state.get("stop_reason"):
        return END
    if state.get("draft_action"):
        return "approval"
    return "model"


builder = StateGraph(AgentGraphState)
builder.add_node("plan", plan_node)
builder.add_node("model", model_node)
builder.add_node("approval", approval_node)
builder.add_edge(START, "plan")
builder.add_edge("plan", "model")
builder.add_conditional_edges("model", route_after_model)
builder.add_edge("approval", "model")
```

`model_node`、`approval_node` 需要你实现。路由函数返回下一个节点名或 END，条件分支由程序决定，不能只依赖模型自然语言。

图节点应尽量职责单一，便于测试和检查点恢复。

## 4. 用 `interrupt` 加入人工审批

```python
from langgraph.types import interrupt


def approval_node(state: AgentGraphState):
    decision = interrupt({
        "type": "approval_request",
        "action": state["draft_action"],
        "summary": "即将创建一条工单，请确认参数和权限。",
    })

    if not decision.get("approved", False):
        return {"stop_reason": "用户拒绝了该操作"}
    return {"approved": True}
```

首次运行到该节点会暂停并返回审批请求。恢复时使用与当前 API 对应的 `Command(resume=...)`，将用户决定传回节点。

审批界面要展示真实工具、参数、操作者和风险，而不是只显示“是否继续”。拒绝也应写入状态与审计。

## 5. Checkpointer 与 thread_id

```python
from langgraph.checkpoint.memory import InMemorySaver

graph = builder.compile(checkpointer=InMemorySaver())

config = {"configurable": {"thread_id": "task-1001"}}
result = graph.invoke({"goal": "研究并创建工单"}, config=config)
```

`InMemorySaver` 仅适合开发，进程重启即丢失。生产使用持久化 Checkpointer，并保证：

- 每个任务有稳定 thread_id。
- 不同用户和任务严格隔离。
- 状态有保留期限和删除机制。
- 恢复时使用相同图版本或明确兼容策略。
- 状态中的敏感数据受到访问控制。

## 6. 恢复不是从暂停那一行简单继续

LangGraph 会根据检查点和节点设计重放执行流程。若一个节点包含多个副作用，恢复时可能重复发送邮件、写库或调用付费 API。

设计原则：

- 非确定性操作和副作用封装成独立任务或节点。
- 写操作使用幂等键和外部结果查询。
- 一个节点尽量只完成一个可恢复动作。
- 检查点保存必要结果，不重复执行已完成副作用。
- 恢复测试覆盖进程崩溃、用户延迟审批和重复恢复。

持久化提供恢复能力，幂等设计保证恢复不制造重复后果。

## 7. 子图与 LangChain 组合

标准工具循环可用 LangChain `create_agent`，外层路由、审批和人工流程用 LangGraph 管理。这样既利用标准抽象，又保留复杂流程控制。

子图适合隔离上下文和职责，但父子图的状态字段、检查点范围和持久化行为要按文档验证，不要假设自动共享所有状态。

## 8. 动手任务：带审批的研究状态图

1. 定义目标、事实、计划、待审批动作和停止原因等状态。
2. 实现计划、模型、检索、审批和回答节点。
3. 使用条件边区分继续检索、直接回答和工具审批。
4. 在创建工单前调用 `interrupt`，展示真实参数。
5. 配置持久化 Checkpointer 和稳定 thread_id。
6. 测试批准、拒绝、进程重启后恢复、重复恢复和图版本变化。
7. 故意在恢复点放置一个写操作，验证幂等键能防止重复工单。

## 本章掌握检查

- 我能用显式状态和条件边表达 Agent 流程。
- 我区分图状态与模型客户端等运行依赖。
- 我能用 interrupt 实现真正可恢复的审批。
- 我知道内存检查点不等于生产持久化，并隔离 thread_id。
- 我把副作用封装并幂等化，避免恢复时重复执行。

## 下一章预告

框架和状态图就绪后，下一章建立评估体系：任务成功率、答案质量、工具轨迹、成本、黄金数据集和回归门禁。
