# 多 Agent 编排与 A2A 的适用边界

多 Agent 不是自然进化方向，而是一种有代价的架构选择。只有在并行探索、上下文隔离或明确专业分工能带来收益时才值得使用，否则它只会增加调用次数、协调错误和调试难度。

## 本章目标

1. 判断单 Agent、确定性工作流和多 Agent 的适用边界。
2. 使用 Orchestrator-Workers 分解可独立执行的任务。
3. 设计 Worker 输入输出契约、上下文隔离和结果合并。
4. 处理部分失败、预算、重复工作和权限传播。
5. 区分 MCP 与 A2A，并用同一评估集比较多 Agent 收益。

## 1. 多 Agent 真正解决什么

可能有价值的场景：

- 多个研究方向可以独立并行探索。
- 子任务需要不同工具权限和上下文。
- 长任务需要把大量中间细节隔离在子 Agent 中。
- 不同角色确实需要不同模型、提示词或专业流程。

不适合的场景：

- 简单问答或单工具任务。
- 步骤强依赖、必须严格串行。
- 只是为了显得“高级”而创建经理、专家、评审等角色。
- 单 Agent 的失败原因尚未通过 Trace 定位。

## 2. Orchestrator-Workers 模式

```text
主 Agent / Orchestrator
├── 拆解任务与分配预算
├── Worker A：资料方向一
├── Worker B：资料方向二
├── Worker C：数据计算
└── 汇总、核查与最终回答
```

主 Agent 负责目标、任务分解、预算和最终校验；Worker 只收到完成子任务所需的信息，并返回结构化结果。

主 Agent 不应把全部系统提示、所有密钥和整个历史复制给每个 Worker。权限按子任务最小化。

## 3. 输入输出契约

```python
from dataclasses import dataclass, field


@dataclass(frozen=True)
class WorkerTask:
    task_id: str
    objective: str
    allowed_tools: tuple[str, ...]
    max_steps: int
    context_ids: tuple[str, ...]


@dataclass(frozen=True)
class WorkerResult:
    task_id: str
    status: str
    findings: list[str]
    source_ids: list[str]
    unresolved: list[str] = field(default_factory=list)
```

`allowed_tools` 是后端强制执行的权限，不是提示建议。`source_ids` 让主 Agent 可以核查，`unresolved` 防止 Worker 把不确定内容包装成确定事实。

## 4. 结果合并不是简单拼接

主 Agent 应：

- 检查每个 Worker 的任务状态和证据。
- 去重并识别相互矛盾的结论。
- 对关键数字或事实进行独立复核。
- 把失败或缺失明确呈现。
- 不让 Worker 直接执行最终高风险写操作。

必要时由确定性代码合并数据，再让模型只负责文字总结。评审 Agent 也需要评估，不能因为是“评审角色”就默认正确。

## 5. 预算、取消与失败传播

每个 Worker 有独立步数、Token、时间和工具预算，同时整个系统有总预算。并行会放大限流和成本，需要并发上限。

一个 Worker 失败时可：

- 重试临时错误。
- 缩小任务范围。
- 使用其他 Worker 的结果完成部分任务。
- 标记缺失并转人工。

取消主任务时必须向所有 Worker 传播取消，避免后台继续消耗费用。收集结果时也应有总超时，不能无限等待最慢分支。

## 6. MCP 与 A2A 的区别

- MCP：Agent 应用连接工具、资源和外部能力。
- A2A：不同 Agent 或服务之间通信与协作的协议思路。

它们可以组合：主 Agent 通过 A2A 调用远程研究 Agent，远程 Agent 再通过 MCP 使用自己的工具。协议不自动提供信任、身份、权限和结果质量，仍需认证、授权、版本和契约测试。

不要为了使用协议把本来同进程的几个函数拆成多个网络服务。

## 7. 用评估证明收益

至少比较：

- 单 Agent 与多 Agent 的任务成功率。
- 总 Token、工具调用和费用。
- 端到端 P50/P95 延迟。
- 引用覆盖、事实错误和重复内容。
- 部分失败、取消和恢复行为。
- 调试与运维复杂度。

多 Agent 只有在质量和效率综合收益明显时才保留。复杂研究中的并行探索可能比单 Agent 更快，但简单任务通常只是更贵。

## 8. 动手任务：并行研究编排器

1. 选择确实可并行的三个研究方向，定义 WorkerTask。
2. 为每个 Worker 限制工具、上下文和预算。
3. 并行执行并设置总超时、总预算和取消传播。
4. 使用 WorkerResult 收集发现、来源和未解决问题。
5. 主 Agent 去重、核查矛盾并生成最终带引用回答。
6. 模拟一个 Worker 超时、一个返回无证据结论和一个恶意返回。
7. 与单 Agent 跑同一评估集，比较成功率、成本和延迟，决定是否保留多 Agent。

## 本章掌握检查

- 我只在并行、隔离或专业分工有明确收益时使用多 Agent。
- 我的 Worker 有最小上下文、工具权限和结构化结果。
- 我的主 Agent 会核查证据和矛盾，而不是直接拼接答案。
- 我控制总预算、并发、取消和部分失败。
- 我能解释 MCP 与 A2A 的区别，并用评估证明多 Agent 的实际价值。

## 下一章预告

下一章把 Agent 服务化：API、认证、配额、配置、灰度、降级、备份和故障手册，形成可运行的生产系统。
