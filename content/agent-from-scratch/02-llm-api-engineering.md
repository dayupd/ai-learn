# LLM 接口工程：结构化输出、重试与模型路由

Agent 的每一步都依赖模型接口。如果接口返回不可解析、超时没有边界、错误类型混乱，再漂亮的 Agent 设计也无法稳定运行。本章先把模型调用变成可靠的基础组件。

## 本章目标

1. 使用结构化 Schema 约束模型输入和输出。
2. 理解工具调用与普通文本回答的不同返回路径。
3. 为模型调用设置超时、有限重试和错误分类。
4. 统计 Token、延迟和成本，支持按任务路由模型。
5. 管理提示词、模型版本和密钥，保证结果可追踪。

## 1. 不用字符串约定代替结构化接口

先定义响应类型：

```python
from typing import Literal

from pydantic import BaseModel, Field


class ToolCall(BaseModel):
    name: str = Field(min_length=1)
    arguments: dict


class ModelReply(BaseModel):
    kind: Literal["final", "tool_call"]
    final_text: str | None = None
    tool_call: ToolCall | None = None
```

适配器负责把具体模型供应商的原生响应转换成这个内部类型，业务层不直接依赖某家 SDK 的字段。

`kind="final"` 时应有 `final_text`；`kind="tool_call"` 时应有 `tool_call`。可在模型校验器中进一步保证二者不会同时缺失或同时出现。

如果模型支持原生结构化输出，应优先使用；不支持时才通过 Schema 提示和严格校验补足，不能把“模型一般会听”当成接口保证。

## 2. 工具调用不是工具执行

模型返回工具调用通常只包含：

```json
{
  "name": "get_weather",
  "arguments": {"city": "北京"}
}
```

适配层解析后，Agent 还要检查工具是否存在、参数是否符合 Schema、用户是否有权限，再交给执行层。供应商返回的函数名和参数也属于不可信输入。

## 3. 统一错误分类

```python
class ModelError(Exception):
    """模型调用基础异常。"""


class ModelTimeout(ModelError):
    """调用超时，可按策略重试。"""


class ModelRateLimited(ModelError):
    """触发限流，应尊重 Retry-After。"""


class ModelResponseInvalid(ModelError):
    """响应结构或内容校验失败，不应盲目重试。"""
```

临时网络故障、限流可有限退避；认证失败、Schema 不匹配和参数错误通常需要修复，不应无限重试。

模型返回结构无效时，可以允许一次“修复格式”的受控重试，但要计入预算并保留原始响应供诊断。

## 4. 超时与重试

模型请求至少设置连接、读取和整体任务超时。重试参数包含最大次数、指数退避、随机抖动和总预算。

```python
from tenacity import retry, retry_if_exception_type, stop_after_attempt, wait_exponential_jitter


@retry(
    retry=retry_if_exception_type((ModelTimeout, ModelRateLimited)),
    stop=stop_after_attempt(3),
    wait=wait_exponential_jitter(initial=1, max=10),
    reraise=True,
)
def call_model_with_retry():
    ...
```

真实 SDK 的异常应先转换成内部错误类型，再应用重试。每次尝试都记录 attempt、延迟和错误，不能只在最终失败时留下“调用失败”。

## 5. Token、成本与延迟统计

每次调用记录：

```python
from dataclasses import dataclass


@dataclass(frozen=True)
class ModelUsage:
    model: str
    prompt_tokens: int
    completion_tokens: int
    latency_ms: int
    estimated_cost: float
```

如果供应商不提供完整用量，应标记为估算或未知，不能伪造精确值。Agent 一次任务包含多次调用，要按 `run_id` 汇总，而不是只看最后一次。

平均成本会掩盖长任务，应同时看 P50/P95 延迟、最大步数和失败任务浪费的费用。

## 6. 模型路由与降级

简单分类、格式化可使用便宜模型；复杂研究和最终综合使用更强模型。路由规则应由评估数据支持，而不是凭价格直觉。

降级要区分：

- 主模型超时：有限重试后切备用模型。
- 主模型内容校验失败：允许格式修复或降级到确定性流程。
- 全部模型不可用：返回明确的暂不可用状态，保留任务上下文。

切换模型可能改变工具选择和答案风格，必须重新跑评估集，不能假设完全等价。

## 7. 配置、提示词和密钥

- 密钥从环境或安全配置读取，不进入代码、日志和工具结果。
- 系统提示词有版本号，变更与代码一起审查。
- 模型名称、参数、Schema、工具列表和提示词版本都写入执行轨迹。
- 开发、测试和生产使用不同配额与权限。
- 评估时固定模型和配置，避免一边换模型一边比较指标。

## 8. 动手任务：实现统一模型客户端

1. 定义内部 `ModelReply`、`ToolCall` 和 `ModelUsage`。
2. 为一个 OpenAI 兼容或你实际使用的供应商实现适配器。
3. 将超时、限流、认证失败和结构错误映射为内部异常。
4. 只对临时错误做最多 3 次退避重试。
5. 记录模型、提示词版本、Token、延迟、成本和 run_id。
6. 实现简单模型与强模型的路由规则及备用模型降级。
7. 测试空响应、错误 JSON、缺失工具参数、超时、401、429 和备用模型切换。

## 本章掌握检查

- 我不会让业务层直接依赖某家 SDK 的原始字段。
- 我知道工具调用只是请求，执行前仍需校验和授权。
- 我只重试临时错误，并记录每次尝试。
- 我按 run_id 汇总模型成本，而不是只看一次调用。
- 我能追踪模型、提示词和 Schema 版本，且不会让密钥进入日志。

## 下一章预告

接口稳定后，下一章亲手实现 Agent Loop：模型决定回答或调用工具，程序执行工具并把结果写回状态，直到满足停止条件。
