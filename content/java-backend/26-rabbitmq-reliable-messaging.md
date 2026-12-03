# RabbitMQ：ACK、重试、死信与幂等消费

消息队列实现异步解耦和削峰，但消息可能重复、延迟、乱序或处理失败。可靠消息不是“发送成功”就结束，而是生产者、Broker、消费者和业务状态共同确认。

## 本章目标

1. 理解 Exchange、Queue、Routing Key 和 Binding。
2. 使用生产者确认、持久化和消费者手动 ACK。
3. 实现有限重试、死信队列和最终失败处理。
4. 使用业务唯一键实现幂等消费。
5. 使用 Outbox 与对账降低数据库和消息不一致。

## 1. 核心组件

- Producer：发布消息。
- Exchange：按类型与规则路由消息。
- Queue：保存待消费消息。
- Binding：连接 Exchange 和 Queue。
- Consumer：处理并确认消息。

Direct、Topic、Fanout 等 Exchange 表达不同路由方式。订单通知使用明确业务事件：

```json
{
  "eventId": "evt-1001",
  "eventType": "OrderCreated",
  "orderId": 1001,
  "occurredAt": "2026-12-03T04:00:00Z",
  "version": 1
}
```

`eventId` 用于幂等与追踪，版本用于兼容，不能只发送一个订单 ID 后让消费者猜全部状态。

## 2. 持久化不等于绝不丢失

队列 durable、消息 persistent、生产者 confirm 可提高可靠性，但还要考虑 Broker 崩溃、路由失败、集群与磁盘。

生产者发布需要确认和失败处理。如果消息不能路由到队列，需要处理 returned/unroutable 消息，而不是只监听网络成功。

关键业务在本地数据库保存 Outbox 记录，后台发布并标记状态，避免数据库已提交但进程在发消息前崩溃。

## 3. 消费者手动 ACK

```java
@Component
class OrderCreatedListener {
    @RabbitListener(queues = "order.created")
    void onMessage(OrderCreatedEvent event) {
        processIdempotently(event);
        // 成功后才 ACK；具体确认由监听器容器配置
    }
}
```

真实配置使用 manual acknowledge，并在失败时按类型决定 reject/requeue。处理成功但 ACK 前崩溃会再次投递，所以消费者必须幂等。

不要在收到消息后立即 ACK 再慢慢处理，否则进程崩溃时业务还没完成。

## 4. 幂等消费

```text
消费者接收 eventId
→ 在数据库唯一插入消费记录
→ 若已存在：返回首次结果或跳过
→ 在同一事务执行业务写入与消费记录
→ 提交后 ACK
```

eventId 唯一约束是最后防线，不能只用内存 Set。若业务已执行但消费记录保存失败，恢复时需要对账。

消费者处理相同事件多次不应重复发送邮件、扣款或创建工单。

## 5. 重试与死信

- 临时外部超时：有限退避重试。
- 数据格式错误：通常直接失败，不无限重试。
- 权限或业务冲突：进入人工或明确失败。
- 超过次数：路由到死信队列，保留原因和原始事件。
- 修复后重放：仍使用相同 eventId 和幂等保护。

无限立即 requeue 会形成消息风暴，占用全部消费者。

## 6. 顺序、延迟与积压

RabbitMQ 单队列、多消费者和网络重试可能让处理顺序变化。需要严格业务顺序时，按订单分区或串行化，并评估吞吐。

延迟消息需要 TTL、延迟插件或任务调度，按当前版本配置。订单超时取消必须与支付结果对账，不能只依赖一条延迟消息。

监控队列深度、最老消息年龄、消费者数、重试率和死信数量。队列持续积压需要扩容或限流，不只清队列。

## 7. Outbox 与业务一致性

```text
同一数据库事务：
  写订单状态 + 写 Outbox 事件
提交
后台发布 Outbox
Broker confirm 后标记 published
消费者幂等执行
```

Outbox 降低“数据库成功、消息没发”的窗口，但发布重复仍可能发生，因此消费者幂等不可省。

外部系统成功但本地状态失败时，通过对账和状态查询恢复，不能只无限重发。

## 8. 动手任务：可靠订单通知

1. 定义 OrderCreated 事件、版本和 eventId。
2. 使用 durable 队列、persistent 消息、生产者 confirm 和未路由处理。
3. 使用手动 ACK，业务成功后才确认。
4. 消费者用 eventId 唯一约束和事务实现幂等。
5. 配置有限重试和死信队列，最终失败可查询与重放。
6. 使用 Outbox 保证订单与待发布事件同事务。
7. 测试重复投递、ACK 前崩溃、格式错误、Broker 不可用、积压和重放。

## 本章掌握检查

- 我理解 Exchange/Queue/Binding 和生产者确认。
- 我知道持久化不等于绝对不丢，Outbox 仍有重复窗口。
- 我在业务成功后 ACK，并用数据库唯一键幂等消费。
- 我限制重试并使用死信，不无限 requeue。
- 我监控积压和延迟，处理顺序、取消和对账。

## 下一章预告

下一章深入事务与性能：事务传播、Hikari 连接池、慢查询、锁等待、超时和连接泄漏。
