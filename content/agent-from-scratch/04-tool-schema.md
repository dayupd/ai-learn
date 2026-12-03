# 工具 Schema 与受控执行层

工具决定 Agent 能不能真正完成任务。好工具让模型容易理解和正确调用，让程序能够验证、授权、恢复和审计。一个函数签名加 JSON 描述只是开始。

## 本章目标

1. 为模型写清工具用途和最小参数 Schema。
2. 使用 Pydantic 校验输入，定义紧凑、可读的输出。
3. 区分参数错误、临时失败、权限拒绝和业务冲突。
4. 加入超时、幂等键和最小权限控制。
5. 测试模型容易误用的地方，而不只测试函数成功路径。

## 1. 工具描述是写给模型看的

```python
from pydantic import BaseModel, Field


class WeatherInput(BaseModel):
    city: str = Field(
        min_length=1,
        max_length=50,
        description="要查询的中文城市名，例如北京、上海",
    )
    unit: str = Field(
        default="celsius",
        pattern="^(celsius|fahrenheit)$",
        description="温度单位，默认摄氏度",
    )
```

工具描述应回答“什么时候使用、不能用于什么”，而不是只写“天气函数”。

参数越少越好。可从当前任务状态确定的参数不要重复让模型填写，例如用户 ID、权限和真实 API 地址应由后端注入。

## 2. 工具注册同时保存 Schema 和执行器

```python
from dataclasses import dataclass
from typing import Callable


@dataclass(frozen=True)
class ToolDefinition:
    name: str
    description: str
    input_model: type[BaseModel]
    handler: Callable[[BaseModel], "ToolResult"]
```

注册表把模型看到的描述、参数校验和真实执行绑定，避免三个地方分别维护造成不一致。

模型返回调用后：

```python
from pydantic import ValidationError


def execute_tool(definition: ToolDefinition, arguments: dict) -> "ToolResult":
    try:
        validated = definition.input_model.model_validate(arguments)
    except ValidationError:
        return ToolResult.failure(
            code="INVALID_ARGUMENTS",
            message="工具参数不符合要求",
            retryable=True,
        )
    return definition.handler(validated)
```

需要导入 `ValidationError`。对模型可展示字段级安全错误，但不把原始输入中的敏感内容写入日志。

## 3. 返回值要帮助下一步决策

```python
from dataclasses import dataclass


@dataclass(frozen=True)
class ToolResult:
    ok: bool
    code: str
    message: str
    data: dict | None = None
    retryable: bool = False

    @classmethod
    def failure(cls, code: str, message: str, retryable: bool = False):
        return cls(ok=False, code=code, message=message, retryable=retryable)
```

成功结果应紧凑，例如天气只返回城市、温度、单位和观测时间，不要把整份供应商 JSON 塞给模型。

错误分类：

- `INVALID_ARGUMENTS`：模型可能修正，允许重试。
- `UPSTREAM_TIMEOUT`：可按预算重试。
- `PERMISSION_DENIED`：停止并请求授权，不能让模型继续尝试。
- `BUSINESS_CONFLICT`：改变计划或转人工。
- `NOT_FOUND`：明确无结果，不等于系统故障。

## 4. 超时和真实执行边界

每个网络工具设置连接与读取超时，每个工具调用还要受 Agent 总预算限制。同步慢函数不要直接堵住异步事件循环；按实现选择线程池或异步客户端。

执行层应记录：

```text
run_id、step、工具名、参数摘要、开始结束时间、
结果 code、重试次数、操作者、审批记录
```

日志不记录完整令牌、密码、隐私字段和原始敏感响应。

## 5. 幂等与副作用

查询工具可重复调用，创建工单、发送邮件、扣款等写工具必须考虑重复执行：

- 使用 `run_id + step + action` 或业务唯一键生成幂等键。
- 数据库建立唯一约束。
- 重试前查询真实状态，不只依赖本地“已成功”标记。
- 相同幂等键但内容不同要拒绝，避免误用。
- 高风险写操作在审批前只生成计划，不执行。

## 6. 最小权限

每个工具单独声明权限：

| 工具 | 权限 |
|---|---|
| 搜索资料 | 只读指定集合 |
| 查询订单 | 仅当前用户订单 |
| 创建工单 | 指定项目和类型 |
| 执行代码 | 默认禁止；确需时使用隔离沙箱 |

工具描述不能代替权限检查。即使模型选择了正确工具，后端仍要根据用户和资源重新授权。

## 7. 动手任务：实现三个生产风格工具

实现天气查询、金额计算和模拟创建工单：

1. 为每个工具定义 Pydantic 输入模型、用途和输出 Schema。
2. 执行前验证参数和调用者权限。
3. 为查询工具设置超时和临时错误重试。
4. 为工单工具加入业务幂等键和唯一约束模拟。
5. 高风险写操作只有 `approved=True` 才允许执行，该值来自审批系统而非模型。
6. 测试缺参数、额外字段、未知工具、超时、权限拒绝、重复创建和错误结果脱敏。
7. 检查返回给模型的内容足够短且包含下一步所需信息。

## 本章掌握检查

- 我的工具描述说明何时使用，参数保持最小。
- 我在执行前校验输入，并返回结构化、可行动结果。
- 我区分可重试错误、权限拒绝和业务冲突。
- 我的写操作有幂等键、审批和审计。
- 我不依赖提示词代替后端权限控制。

## 下一章预告

工具可靠后，下一章解决循环失控：显式状态、计划、预算、重复动作检测、停止原因和失败降级。
