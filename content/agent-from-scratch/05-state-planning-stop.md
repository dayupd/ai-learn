# 状态、规划与停止条件

很多 Agent 失败不是模型不会回答，而是系统不知道“已经完成什么、还缺什么、什么时候应该停”。把状态只塞进聊天记录会让控制越来越困难，因此要把任务状态和对话内容分开管理。

## 本章目标

1. 使用显式状态保存目标、事实、动作、预算和停止原因。
2. 区分模型规划与程序控制，避免把流程完全交给自由文本。
3. 实现最大步数、时间、Token 和费用预算。
4. 检测重复动作、无进展循环和工具连续失败。
5. 设计成功、失败、超限和人工介入等明确终态。

## 1. 对话历史不等于任务状态

聊天历史主要供模型阅读；任务状态供程序判断和恢复。

```python
from dataclasses import dataclass, field
from typing import Literal


@dataclass
class AgentState:
    goal: str
    status: Literal[
        "running", "succeeded", "failed", "budget_exceeded", "needs_human"
    ] = "running"
    facts: list[str] = field(default_factory=list)
    actions: list[str] = field(default_factory=list)
    step_count: int = 0
    token_used: int = 0
    estimated_cost: float = 0.0
    consecutive_failures: int = 0
    stop_reason: str | None = None
```

`facts` 保存已确认信息，`actions` 保存已执行动作摘要。模型可以通过结构化输出建议更新，但程序必须验证，不允许模型直接把状态改成“成功”。

## 2. 规划应该服务于行动

一个简单计划可以是：

```json
{
  "steps": [
    {"id": "collect", "description": "收集两组独立资料", "status": "pending"},
    {"id": "verify", "description": "交叉核对关键数字", "status": "pending"},
    {"id": "write", "description": "生成带引用摘要", "status": "pending"}
  ]
}
```

计划不是越多越好。短任务可能不需要显式计划；长任务需要计划来防止遗漏和重复。程序应根据工具结果更新状态，模型可建议修改计划，但不能跳过必需校验步骤。

对于固定审批、固定格式检查等步骤，用代码强制，而不是希望模型记得。

## 3. 预算必须是多维的

只限制步数还不够：

```python
from dataclasses import dataclass


@dataclass(frozen=True)
class Budget:
    max_steps: int = 8
    max_tokens: int = 30000
    max_cost: float = 1.0
    max_seconds: float = 120.0


def remaining_actions(state: AgentState, budget: Budget) -> bool:
    return (
        state.step_count < budget.max_steps
        and state.token_used < budget.max_tokens
        and state.estimated_cost < budget.max_cost
    )
```

真实实现还要使用单调时钟检查总耗时。模型调用、工具执行和重试都消耗预算；预算耗尽时保存状态并返回 `budget_exceeded`，而不是悄悄继续。

## 4. 检测重复与无进展

```python
def action_signature(tool_name: str, arguments: dict) -> str:
    import json
    return tool_name + ":" + json.dumps(
        arguments, sort_keys=True, ensure_ascii=False
    )


def is_repeated(state: AgentState, signature: str, limit: int = 2) -> bool:
    recent = state.actions[-limit:]
    return len(recent) == limit and all(item == signature for item in recent)
```

相同工具和参数连续出现通常意味着无进展。可采取：

- 把重复警告写回模型，要求改变策略。
- 限制同一工具连续调用次数。
- 检查新事实数量是否增加。
- 连续失败达到阈值后停止并降级。

工具名相同但参数不同也可能是有效探索，所以同时观察结果和新事实，不机械禁止所有重复。

## 5. 明确停止原因

至少区分：

- `succeeded`：结果通过程序要求的校验。
- `failed`：不可恢复错误。
- `budget_exceeded`：步数、Token、费用或时间耗尽。
- `needs_human`：高风险操作、信息不足或多次无进展。
- `cancelled`：用户或系统主动取消。

“模型说完成”不应直接等于 `succeeded`。研究任务可要求引用齐全，写工具任务可要求外部系统返回成功且记录幂等结果。

## 6. 降级与人工介入

停止不是扔掉上下文。预算耗尽或需要人工时，应返回：

- 当前已完成事实和来源。
- 已执行动作及副作用。
- 未完成步骤和阻塞原因。
- 下一步建议与恢复入口。

这样人工可以接管，而不是重新开始。高风险操作一旦触发，应停止自动执行，不能让模型通过继续对话绕过审批。

## 7. 动手任务：给单 Agent 加状态机

1. 将 `AgentState` 与消息历史分开保存。
2. 加入步数、Token、费用和总时间预算。
3. 用动作签名检测连续重复调用，并记录新增事实。
4. 为成功、失败、超限、取消和人工介入定义停止原因。
5. 工具连续失败 3 次后降级，不继续盲目重试。
6. 人工介入时输出结构化进度摘要和恢复入口。
7. 测试正常完成、重复搜索、无新事实、工具连续失败、预算耗尽和危险操作暂停。

## 本章掌握检查

- 我区分模型消息和程序任务状态。
- 我的计划有明确状态，关键步骤由程序校验。
- 我同时限制步数、Token、费用和时间。
- 我能识别重复动作和无进展，而不是只限制总步数。
- 我的每种停止都有原因、进度摘要和恢复路径。

## 下一章预告

状态清晰后，下一章解决上下文膨胀：Write/Select/Compress/Isolate，短期状态、长期记忆、结构化笔记和上下文污染。
