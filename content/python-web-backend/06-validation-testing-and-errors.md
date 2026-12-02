# 输入校验、业务错误与接口测试

可靠 API 需要区分三类问题：请求字段不合法、业务状态不允许、服务器内部故障。测试则要验证状态码、响应内容、数据库副作用和权限，而不是只检查函数能被调用。

## 本章目标

1. 使用 Pydantic 校验类型、长度、范围和跨字段规则。
2. 把字段错误、业务冲突和系统异常映射为一致响应。
3. 使用 FastAPI TestClient 测试 API 和依赖。
4. 在测试数据库验证事务、约束和对象级权限。
5. 建立正常、边界、失败和回归测试，不只测成功路径。

## 1. 字段校验

```python
from pydantic import BaseModel, Field, model_validator


class OrderCreate(BaseModel):
    product_id: int = Field(gt=0)
    quantity: int = Field(gt=0, le=100)
    coupon_code: str | None = Field(default=None, max_length=30)
```

校验应限制实际业务上限，防止超大数量和异常输入。

跨字段规则：

```python
from datetime import date


class DateRange(BaseModel):
    start: date
    end: date

    @model_validator(mode="after")
    def check_range(self):
        if self.end < self.start:
            raise ValueError("结束日期不能早于开始日期")
        return self
```

需要导入 `datetime.date`。字段格式正确不代表业务允许，例如商品是否存在、库存是否足够应在服务层和数据库约束处理。

## 2. 业务错误不要都变成 422

- 缺少必填字段或数量小于 1：422。
- 订单不存在：404。
- 已完成订单不允许取消：409。
- 未登录：401。
- 无对象权限：403 或按策略 404。
- 数据库唯一冲突：通常 409。
- 未预期数据库故障：500，记录内部日志，不暴露堆栈。

可定义业务异常：

```python
class OrderStateError(Exception):
    pass


@app.exception_handler(OrderStateError)
def handle_order_state_error(request, error):
    return JSONResponse(
        status_code=409,
        content={"error": {"code": "INVALID_ORDER_STATE", "message": str(error)}},
    )
```

需要导入 `JSONResponse`。生产错误消息使用稳定、安全文本；内部异常记录 request_id，响应只带必要信息。

## 3. TestClient 接口测试

```python
from fastapi.testclient import TestClient

client = TestClient(app)


def test_health():
    response = client.get("/health")
    assert response.status_code == 200
    assert response.json() == {"status": "ok"}
```

创建接口：

```python
def test_create_book_rejects_negative_price():
    response = client.post(
        "/books",
        json={"title": "Python", "price_cents": -1},
    )
    assert response.status_code == 422
```

还要检查响应 Body 的错误码，不只检查状态码。

## 4. 替换依赖，但不替掉要测试的核心

测试可使用依赖覆盖：

```python
app.dependency_overrides[get_current_user] = lambda: test_user
```

结束后恢复或清空，避免污染其他测试。适合模拟认证用户、时钟和外部服务。

若测试目标是权限和数据库所有权，就不要把查询服务全部 mock 掉。应使用测试数据库，创建两个用户和各自订单，验证用户 A 无法访问用户 B 的记录。

## 5. 数据库测试与副作用

创建订单成功不能只断言 201，还应：

- 数据库恰好新增一张订单。
- 明细数量和金额正确。
- 库存按预期扣减。
- 幂等键重复请求不新增第二单。
- 失败时订单和库存都未留下半状态。

测试环境不能使用生产数据库。数据库 URL 由独立配置提供，并加防误连生产保护。测试数据独立创建、独立清理，不依赖执行顺序。

SQLite 可覆盖部分模型测试，但行锁、并发和方言行为要在目标生产数据库类型上补测。

## 6. 最小测试矩阵

| 类别 | 示例 |
|---|---|
| 正常 | 创建、查询、更新、删除合法资源 |
| 边界 | 空列表、最大分页、最大数量、重复提交 |
| 校验 | 缺字段、错误类型、跨字段冲突 |
| 认证 | 无令牌、过期、退出后复用 |
| 授权 | 他人对象、普通用户调用管理员接口 |
| 事务 | 中途失败无部分写入 |
| 回归 | 每个已修复 bug 先添加失败测试 |

覆盖率可帮助找未测代码，但 100% 覆盖不等于所有业务行为正确。

## 7. 动手任务：订单 API 测试集

1. 为创建订单编写字段校验、跨字段和业务冲突测试。
2. 使用 TestClient 验证 201、401、403/404、409、422。
3. 在测试数据库验证成功后的订单、明细和库存。
4. 模拟明细写入失败，确认订单和库存都回滚。
5. 用两个用户测试对象级权限。
6. 对同一幂等键发送两次请求，确认只创建一单并返回一致结果。
7. 检查 500 响应不包含 SQL、路径、密码或堆栈。
8. 每次修复新 bug 时先补能失败的回归测试。

## 本章掌握检查

- 我能区分字段校验、业务规则和系统故障。
- 我的错误响应有稳定 code、合适状态码和安全 message。
- 我测试 API 时同时检查 Body 和数据库副作用。
- 我不会为了“方便” mock 掉正要测试的权限和事务。
- 我的测试独立、可重复，并覆盖失败与回归路径。

## 下一章预告

下一章学习请求外任务、重试和可观测性：何时使用任务队列，怎样保证幂等，如何用日志、指标、请求 ID 和健康检查理解线上行为。
