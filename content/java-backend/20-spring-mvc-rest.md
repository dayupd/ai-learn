# Spring MVC：REST API、校验、错误与分页

Controller 负责 HTTP 协议转换，不承担全部业务。一个可用 API 需要输入输出模型、准确状态码、统一错误、分页和幂等，而不是所有操作都返回 200。

## 本章目标

1. 使用 @RestController 和映射注解实现资源接口。
2. 使用 DTO 与 Bean Validation 校验输入。
3. 使用 ResponseEntity 和统一异常映射状态码。
4. 实现分页、排序和最大页大小。
5. 处理创建幂等、对象权限和安全错误输出。

## 1. 输入与输出模型分离

```java
record CreateOrderRequest(
    @NotNull Long productId,
    @Min(1) @Max(100) Integer quantity,
    @NotBlank @Size(max = 200) String note
) {}

record OrderResponse(
    Long id,
    Long productId,
    Integer quantity,
    Long totalCents,
    String status
) {}
```

输入允许用户提供的字段，输出只包含可公开字段。不要直接把数据库 Entity 暴露到 API，防止敏感字段和关联对象被序列化。

金额使用 long 分，状态和枚举按业务定义，前端不能自报管理员或所有者。

## 2. Controller

```java
@RestController
@RequestMapping("/api/orders")
class OrderController {
    private final OrderService service;

    OrderController(OrderService service) {
        this.service = service;
    }

    @PostMapping
    ResponseEntity<OrderResponse> create(
            @Valid @RequestBody CreateOrderRequest request,
            Authentication authentication) {
        OrderResponse response = service.create(
            request,
            authentication.getName()
        );
        return ResponseEntity.status(HttpStatus.CREATED).body(response);
    }

    @GetMapping("/{id}")
    OrderResponse get(@PathVariable Long id, Authentication authentication) {
        return service.getOwned(id, authentication.getName());
    }
}
```

创建成功返回 201。查询使用当前认证身份，服务层验证订单属于该用户，不能只凭 ID 读取。

`Authentication.getName()` 是否对应用户 ID 取决于认证实现，真实项目使用明确主体 ID。

## 3. GET、PATCH 和 DELETE

- GET 查询，不应修改业务状态。
- PATCH 局部更新，区分未提供字段和显式 null。
- DELETE 删除或停用，按资源语义返回 204 或结果。
- 状态冲突如已完成订单不能取消，返回 409。
- 未认证 401，无权限 403 或按策略 404。
- 字段校验失败通常 400/422，项目保持统一。

不要把所有业务错误映射成 500，也不要所有异常都返回 200。

## 4. 统一错误响应

```java
record ApiError(String code, String message, String requestId) {}

@RestControllerAdvice
class GlobalExceptionHandler {
    @ExceptionHandler(InsufficientStockException.class)
    ResponseEntity<ApiError> handleStock(
            InsufficientStockException error,
            HttpServletRequest request) {
        return ResponseEntity.status(HttpStatus.CONFLICT).body(
            new ApiError(
                "INSUFFICIENT_STOCK",
                error.getMessage(),
                String.valueOf(request.getAttribute("requestId"))
            )
        );
    }
}
```

requestId 可由项目过滤器写入 request attribute，并同时放入日志 MDC。若没有生成，应为 null 或统一生成，不能调用并不存在的自定义方法。

未知异常记录内部日志，响应只给通用提示与 requestId，不返回 SQL、堆栈和内部路径。

## 5. 分页与排序

```text
GET /api/orders?page=0&size=50&sort=createdAt,desc
```

服务端限制 size 最大值，排序字段使用允许列表，不直接把用户输入拼进 SQL。数据持续写入时游标分页可更稳定，简单管理后台可使用页码。

返回内容、总数、页码和是否有下一页，字段约定稳定。空页是正常结果，不访问第一条。

## 6. 创建幂等

客户端为一次创建生成 Idempotency-Key，服务端绑定用户和业务动作：

- 唯一约束防止重复创建。
- 相同键重复请求返回首次结果。
- 相同键不同内容拒绝。
- 数据库事务保证订单、明细和幂等记录一致。
- 按钮置灰不是服务端保障。

网络超时只说明客户端没收到结果，不代表创建没成功。

## 7. API 文档与测试

使用 SpringDoc/OpenAPI 生成文档，并检查文档是否暴露内部字段。接口测试使用 MockMvc 或真实 HTTP，检查：

- 状态码和错误 code。
- 请求校验和响应模型。
- 数据库实际写入。
- 对象权限与未认证。
- 分页边界和重复创建。

## 8. 动手任务：后台订单管理 API

1. 实现创建、列表、详情、取消和删除草稿接口。
2. 使用请求/响应 DTO 和 Bean Validation。
3. 统一错误 code、message 和 requestId，未知异常不泄露堆栈。
4. 实现有界分页、排序白名单和空页。
5. 创建使用幂等键和数据库唯一约束。
6. 所有对象接口验证当前用户所有权。
7. 编写测试覆盖 201、400/422、401、403/404、409 和数据库副作用。

## 本章掌握检查

- 我分离 API DTO 和数据库实体。
- 我使用准确状态码和统一安全错误。
- 我限制分页大小、排序字段和空结果。
- 我的创建有服务端幂等与唯一约束。
- 我在每个对象接口执行权限，并验证数据库副作用。

## 下一章预告

下一章学习 MySQL：表约束、索引、SQL、事务隔离、执行计划和参数化查询。
