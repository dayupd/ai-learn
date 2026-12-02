# SQL、数据约束、索引与事务

数据库不仅保存数据，还应在并发和异常情况下保护数据完整性。应用层的 `if not exists` 不能替代唯一约束，前端校验也不能替代后端和数据库校验。

## 本章目标

1. 设计主键、外键、唯一、非空和检查约束。
2. 根据查询创建索引，并用执行计划验证。
3. 理解事务提交、回滚和并发竞争。
4. 防止库存超卖、重复订单和重复写入。
5. 识别 N+1 查询和无分页全表读取。

## 1. 用约束表达业务事实

```sql
CREATE TABLE users (
    id BIGINT PRIMARY KEY,
    email VARCHAR(320) NOT NULL UNIQUE,
    password_hash TEXT NOT NULL,
    created_at TIMESTAMP NOT NULL
);

CREATE TABLE orders (
    id BIGINT PRIMARY KEY,
    user_id BIGINT NOT NULL REFERENCES users(id),
    status VARCHAR(20) NOT NULL,
    total_cents BIGINT NOT NULL CHECK (total_cents >= 0),
    created_at TIMESTAMP NOT NULL
);
```

- 主键标识记录。
- 外键保护引用关系。
- 唯一约束防止重复邮箱。
- 非空和检查约束阻止无效状态进入。
- 金额使用整数分，不使用二进制浮点做精确金额。

具体自增主键、时间类型和约束语法随 PostgreSQL、MySQL、SQLite 而异，应按目标数据库调整。迁移脚本需要针对实际数据库验证。

## 2. 外键删除策略

`ON DELETE CASCADE` 可能方便，也可能一次误删大量关联数据。订单、审计和财务记录通常不能为了删用户就物理级联消失。

可选策略：

- 禁止删除被引用记录。
- 使用软删除或停用状态。
- 匿名化隐私字段，同时保留合法审计记录。
- 对真正附属且无独立价值的数据才谨慎级联。

删除策略是业务与合规决定，不是数据库默认值的小细节。

## 3. 索引服务查询

```sql
CREATE INDEX idx_orders_user_created
ON orders(user_id, created_at);
```

复合索引的列顺序与查询条件、排序有关。索引能加速读取，也会增加写入和存储成本。

使用 `EXPLAIN` 或 `EXPLAIN ANALYZE` 检查执行计划。后者可能真实执行语句，对写操作或重查询要谨慎。

不要盲目给每列建索引；低选择性布尔列单独索引往往收益有限，应以实际查询和数据分布判断。

## 4. 事务：一组操作要么都成功，要么都失败

创建订单可能同时：

1. 写入订单。
2. 写入订单明细。
3. 扣减库存。
4. 写入幂等记录。

任何一步失败，前面操作都应回滚。只提交一半会造成有订单无库存记录等不一致。

Python 伪流程：

```python
with transaction():
    order = create_order_record()
    create_order_items(order)
    decrease_stock(order)
    record_idempotency(order)
# 正常离开才提交，异常则回滚
```

不要在事务中长时间请求外部支付或发送邮件；外部系统无法随数据库一起回滚。应先设计状态和任务，再通过可靠流程协调。

## 5. 防止库存超卖

两个请求同时读到库存 1，都判断足够，再都扣减，就可能超卖。

可选方案：

- 使用带条件的原子更新：`UPDATE products SET stock = stock - ? WHERE id = ? AND stock >= ?`，检查受影响行数。
- 在支持的数据库中使用行锁和事务。
- 高并发下设计队列、预占库存和超时释放，但仍需数据库约束。

“先 SELECT 再 UPDATE”若不锁或不带原子条件，存在竞争窗口。

## 6. N+1 与无界读取

先查 100 个订单，再为每个订单单独查用户，会产生 101 次查询。解决：

- SQL JOIN。
- ORM 的 `selectinload`、`joinedload` 等明确加载策略。
- 批量 `IN` 查询后在应用组装。

列表接口必须分页、排序并限制最大页大小。`SELECT *` 还会取回不需要的敏感或大字段，生产查询选择明确列。

## 7. 动手任务：订单数据库设计

1. 设计用户、商品、订单、订单明细和幂等键表。
2. 为金额、库存、状态和唯一键添加约束。
3. 明确每个外键的删除策略。
4. 为“用户订单列表”和“订单明细查询”设计索引并查看执行计划。
5. 写一个创建订单事务，任一步失败全部回滚。
6. 用条件更新实现库存不足时不扣减，并测试两个并发事务。
7. 找出潜在 N+1，并用批量加载修复。

## 本章掌握检查

- 我用数据库约束保护关键业务事实，不只靠前端。
- 我能解释外键删除策略的影响。
- 我用执行计划和真实查询评估索引。
- 我的多步写入有明确事务边界。
- 我能防止简单库存竞争，并识别 N+1 和无分页风险。

## 下一章预告

下一章使用 SQLAlchemy 2.0 和 Alembic 管理模型、Session 与迁移，把数据库操作组织成可维护、可测试的持久化层。
