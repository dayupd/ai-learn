# Spring Boot 测试与事务：回滚、传播和外部副作用

Spring 的 `@Transactional` 能管理数据库事务，但只有代理真正拦截方法调用才生效。测试也不能只 mock 数据库，需要在真实目标数据库验证约束、锁和回滚。

## 本章目标

1. 区分单元、切片、集成和端到端测试。
2. 使用 MockMvc、测试数据库和 Testcontainers。
3. 使用 @Transactional 管理服务事务与回滚。
4. 理解代理、自调用、传播和只读事务。
5. 处理外部 API、消息与数据库不能共同回滚的问题。

## 1. 测试层次

- 单元测试：金额、库存、状态迁移，不启动 Spring。
- 切片测试：@WebMvcTest 验证 Controller 和安全，@DataJpaTest 等验证特定持久化。
- 集成测试：Spring 上下文、真实 MySQL、MyBatis 和事务。
- 端到端：真实 HTTP、认证、数据库、消息和前端主流程。

MyBatis 项目可使用适合的测试切片或 @SpringBootTest；不要只复制 JPA 注解而不确认适用。

## 2. Controller 测试

```java
@WebMvcTest(OrderController.class)
class OrderControllerTest {
    @Autowired
    MockMvc mockMvc;

    @MockBean
    OrderService orderService;

    @Test
    void rejectsInvalidQuantity() throws Exception {
        mockMvc.perform(post("/api/orders")
                .contentType(MediaType.APPLICATION_JSON)
                .content("{\"productId\":1,\"quantity\":0,\"note\":\"x\"}"))
            .andExpect(status().isBadRequest());
    }
}
```

`@MockBean` 在当前 Spring Boot 版本可能已有替代建议，按当前测试文档使用；核心思想是只替换服务依赖，验证 Controller 校验。

安全测试需要启用正确认证配置，而不是全局关闭安全后声称接口安全。

## 3. Testcontainers 与真实数据库

```java
@Testcontainers
@SpringBootTest
class OrderServiceIntegrationTest {
    @Container
    static MySQLContainer<?> mysql = new MySQLContainer<>("mysql:8.4");

    @DynamicPropertySource
    static void properties(DynamicPropertyRegistry registry) {
        registry.add("spring.datasource.url", mysql::getJdbcUrl);
        registry.add("spring.datasource.username", mysql::getUsername);
        registry.add("spring.datasource.password", mysql::getPassword);
    }
}
```

Testcontainers 启动受控 MySQL，验证真实 SQL、约束、事务和锁。版本使用与生产兼容的受控镜像，测试结束销毁。

绝不能把集成测试指向生产数据库。启动前检查 URL 和环境，防止误清数据。

## 4. @Transactional 服务边界

```java
@Service
class OrderService {
    @Transactional
    public OrderResponse create(CreateOrderCommand command) {
        reserveStock(command);
        OrderEntity order = insertOrder(command);
        insertItems(order.getId(), command.items());
        saveIdempotency(command.idempotencyKey());
        return toResponse(order);
    }
}
```

默认情况下，RuntimeException 通常触发回滚，受检异常是否回滚要按配置。业务可选择 `rollbackFor` 明确，但不要把所有异常吞掉后仍返回成功。

事务内不要执行慢速支付、邮件或远程调用，长事务会占用连接和锁。

## 5. 代理与自调用

```java
public void outer() {
    this.inner(); // inner 上的 @Transactional 可能不会被代理拦截
}

@Transactional
public void inner() { ... }
```

Spring 默认通过代理实现事务，自调用绕过代理。解决：重新拆分 Bean、由外层建立事务或调整设计，不要随意暴露代理对象。

同类中 outer 已有事务时 inner 通常加入现有事务，关键是不要依赖看似注解就新建独立事务。

## 6. 传播与只读事务

常见传播：

- REQUIRED：有事务则加入，否则新建。
- REQUIRES_NEW：挂起当前并新建，需谨慎，可能导致部分提交。
- NESTED：使用保存点，取决于数据库与支持。
- SUPPORTS 等：按当前语义使用。

查询可使用 `@Transactional(readOnly = true)` 提供只读提示和优化机会，不等于数据库绝对禁止写入，也不要依赖它做权限。

事务传播应服务业务边界，不为了“每个方法都加上”而使用 REQUIRES_NEW。

## 7. 数据库与外部系统一致性

数据库回滚不能撤销已发邮件和第三方扣款。常见方案：

- 先创建本地任务和 Outbox 记录，提交后异步执行。
- 外部写操作使用幂等键。
- 保存 pending/confirmed/failed 状态。
- 重试与对账查询真实外部状态。
- 最终不一致进入补偿或人工处理。

不要在事务提交前发送无法撤回的通知，也不要宣称数据库事务是分布式事务。

## 8. 动手任务：订单事务与测试闭环

1. 在 OrderService 建立创建订单事务，统一订单、明细、库存和幂等记录。
2. 使用 Testcontainers MySQL 验证唯一约束、库存条件和失败回滚。
3. 编写 MockMvc 校验、认证和对象权限测试。
4. 制造自调用，解释事务为何可能不生效并重构。
5. 验证受检异常和 RuntimeException 的回滚配置。
6. 将通知改为 Outbox 任务，外部调用使用幂等键。
7. 测试中途异常、重复创建、库存竞争、外部成功但本地失败和恢复。

## 本章掌握检查

- 我按单元、切片、集成和端到端分层测试。
- 我使用 Testcontainers 验证真实数据库，而不是全部 mock。
- 我理解事务代理、自调用、传播和回滚规则。
- 我不在数据库事务中执行慢速不可回滚外部操作。
- 我使用 Outbox、幂等、状态和对账处理跨系统一致性。

## 下一章预告

下一章进入 Redis：缓存策略、过期、穿透/击穿/雪崩、一致性和分布式锁。
