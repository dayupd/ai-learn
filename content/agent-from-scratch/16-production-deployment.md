# Agent 服务化部署与运行保障

把 Agent 部署到生产环境，不能只暴露一个 `/chat`。你需要任务接口、状态查询、审批恢复、认证配额、持久状态、模型降级、灰度发布和故障处理。

## 本章目标

1. 设计运行、查询、审批和取消等任务 API。
2. 使用异步任务状态避免长请求无限等待。
3. 配置认证、配额、密钥、日志和生产持久化。
4. 实现模型降级、灰度发布和回滚。
5. 建立备份、故障手册和真实上线验收。

## 1. 从聊天接口到任务接口

长任务建议：

```text
POST /agent/runs → 202 + run_id
GET /agent/runs/{id} → 状态、结果、待审批动作
POST /agent/runs/{id}/approval → 批准或拒绝
POST /agent/runs/{id}/cancel → 请求取消
GET /agent/runs/{id}/trace → 按权限查看审计轨迹
```

创建运行使用幂等键，避免客户端超时重试创建多个任务。状态至少包含 queued/running/waiting_human/succeeded/failed/cancelled。

## 2. FastAPI 接口骨架

```python
from fastapi import FastAPI, status
from pydantic import BaseModel, Field

app = FastAPI(title="Agent Service")


class RunRequest(BaseModel):
    goal: str = Field(min_length=1, max_length=4000)
    idempotency_key: str = Field(min_length=8, max_length=100)


class RunAccepted(BaseModel):
    run_id: str
    status: str


@app.post(
    "/agent/runs",
    response_model=RunAccepted,
    status_code=status.HTTP_202_ACCEPTED,
)
def create_run(request: RunRequest):
    # 验证用户、配额和幂等键，创建持久任务并交给可靠 worker
    task = create_or_get_task(request)
    return RunAccepted(run_id=task.id, status=task.status)
```

真实实现不能把用户目标直接当作系统指令，也不能让客户端传入角色、权限或审批状态。`create_or_get_task` 还要绑定当前用户。

长任务在 worker 执行，FastAPI 进程只负责任务创建和状态查询。简单进程内 BackgroundTasks 不等于可靠长任务队列。

## 3. 认证、授权与配额

- 每个 run 绑定用户，查询、审批、取消都检查所有权。
- 管理员工具和普通用户工具分离。
- 按用户和任务设置并发、步数、Token、费用和每日额度。
- 对模型、检索和外部工具分别限流。
- 审批接口验证待审批动作与当前参数一致，防止篡改。
- 请求体、文件上传和 Trace 查询设置大小与权限限制。

配额耗尽返回明确状态和恢复方式，不继续产生隐藏费用。

## 4. 生产配置与状态

生产配置包括模型与备用模型、数据库、Checkpointer、队列、检索、MCP Server、允许域名、日志级别和预算。

密钥从安全配置读取，开发、测试和生产隔离。启动时验证必需配置，缺失拒绝启动。

生产 Checkpointer 和任务数据库需要：

- 用户隔离和访问控制。
- 备份与恢复演练。
- 状态和代码版本兼容。
- 数据保留与删除策略。
- 迁移期间旧任务恢复方案。

## 5. 模型降级与灰度发布

模型故障可有限重试后切备用模型，但切换前必须用评估集验证行为和成本。全部模型不可用时保留任务状态，返回可恢复的暂不可用，不编造结果。

灰度发布先让少量内部任务使用新版本，比较：

- 任务成功率和安全拦截。
- P95 延迟和每成功任务成本。
- 工具错误和人工接管。
- 恢复与重复副作用。

出现异常时按 run 版本路由回旧版本；数据库和状态 Schema 变更要兼容旧任务，不能只回滚代码。

## 6. 运行保障

必备告警：

- 成功率和错误率异常。
- 模型或工具持续超时。
- 队列积压、等待审批过多。
- 单用户成本或调用次数异常。
- 危险操作和注入拦截异常。
- 恢复失败和重复副作用。

故障手册写清如何禁用工具、停止队列、切换模型、轮换密钥、恢复备份和通知用户。不要等事故发生时才第一次执行。

## 7. 上线验收

- 新用户注册/认证和最小权限正确。
- 创建任务、查询、审批、拒绝和取消全部可用。
- 重复创建请求只产生一个 run。
- 进程重启和 worker 重启后任务可恢复。
- 主模型失败能降级，全部失败可恢复等待。
- 配额、权限、日志脱敏和数据隔离通过测试。
- 灰度版本和旧版本能按 run 路由。
- 备份恢复和故障禁用工具经过真实演练。

## 8. 动手任务：把 Agent 部署为任务服务

1. 实现运行、状态、审批、取消和 Trace API。
2. 使用持久任务和 worker，不用长连接独占请求。
3. 加入用户认证、对象级权限和任务配额。
4. 配置生产 Checkpointer、备份和状态迁移。
5. 实现主备模型、灰度路由和版本回滚。
6. 接入核心指标、告警和故障禁用开关。
7. 在测试环境完成一次进程崩溃、模型故障、重复请求和备份恢复验收。

## 本章掌握检查

- 我的 Agent API 以任务为中心，支持状态、审批和取消。
- 我不会让客户端自报权限或审批状态。
- 我的生产状态、密钥、配额和用户隔离完整。
- 我能灰度、降级和回滚，并考虑旧任务状态兼容。
- 我有可执行的告警、备份、故障手册和上线验收。

## 下一章预告

最后一章整合全部能力，完成可审计的研究与任务执行 Agent，并用评估、安全、成本和恢复报告进行最终验收。
