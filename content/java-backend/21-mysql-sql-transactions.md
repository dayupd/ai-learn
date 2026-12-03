# MySQL：约束、索引、SQL 与事务隔离

数据库负责数据完整性，不只是保存 Java 对象。主键、唯一约束、事务和索引必须从业务不变量出发设计，不能只靠应用层的 if 判断。

## 本章目标

1. 设计用户、商品、订单和订单明细表。
2. 使用主键、外键、唯一、非空和检查约束。
3. 编写参数化查询、连接和聚合。
4. 使用索引与 EXPLAIN 分析查询。
5. 理解事务隔离、锁和并发库存。

## 1. 数据表与约束

```sql
CREATE TABLE users (
    id BIGINT PRIMARY KEY AUTO_INCREMENT,
    email VARCHAR(320) NOT NULL UNIQUE,
    password_hash VARCHAR(255) NOT NULL,
    created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE products (
    id BIGINT PRIMARY KEY AUTO_INCREMENT,
    name VARCHAR(200) NOT NULL,
    price_cents BIGINT NOT NULL,
    stock INT NOT NULL,
    CHECK (price_cents >= 0),
    CHECK (stock >= 0)
);

CREATE TABLE orders (
    id BIGINT PRIMARY KEY AUTO_INCREMENT,
    user_id BIGINT NOT NULL,
    status VARCHAR(20) NOT NULL,
    total_cents BIGINT NOT NULL,
    created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT fk_orders_user FOREIGN KEY (user_id) REFERENCES users(id)
);
```

金额使用整数分。外键删除策略按业务设置，财务与订单记录不应因为删除用户就任意级联消失。

检查约束和默认行为按 MySQL 版本验证，生产迁移在目标环境测试。

## 2. 查询与聚合

```sql
SELECT id, user_id, total_cents, created_at
FROM orders
WHERE user_id = ?
  AND created_at >= ?
  AND created_at < ?
ORDER BY created_at DESC, id DESC
LIMIT ? OFFSET ?;
```

日期使用包含开始、不包含结束，排序增加唯一 ID 避免同一时间顺序不稳定。

聚合：

```sql
SELECT
    user_id,
    COUNT(*) AS order_count,
    SUM(total_cents) AS revenue_cents
FROM orders
GROUP BY user_id;
```

订单表中一行一订单时 COUNT(*) 合理；订单明细表要 COUNT(DISTINCT order_id)。SUM 对空组通常没有结果，对全 NULL 列可能返回 NULL，Java 映射要处理。

## 3. 参数化与 SQL 注入

MyBatis 使用 `#{}`，JDBC 使用 `?`，不要把用户输入拼进 SQL：

```java
String sql = "SELECT * FROM users WHERE email = ?";
try (PreparedStatement statement = connection.prepareStatement(sql)) {
    statement.setString(1, email);
    // 执行查询
}
```

排序列等不能直接用占位符时，使用固定白名单映射，不接受任意列名。

## 4. 索引与执行计划

```sql
CREATE INDEX idx_orders_user_created
ON orders(user_id, created_at, id);
```

复合索引列顺序与查询、排序有关。索引有写入和存储成本，不要给每列都建。

```sql
EXPLAIN SELECT ...
```

查看访问类型、使用索引、扫描行数和额外操作。EXPLAIN ANALYZE 在支持版本中可能实际执行，谨慎用于生产重查询。

慢查询优化先减少扫描与返回数据，再考虑缓存；不要只加索引而忽视连接、排序和函数。

## 5. 事务与隔离

创建订单需要写订单、明细和扣库存，要么全部成功，要么回滚。

```text
开始事务
→ 检查并原子扣库存
→ 写订单与明细
→ 写幂等记录
→ 提交
任一步失败 → 回滚
```

隔离级别影响脏读、不可重复读、幻读和锁行为。MySQL 常用 InnoDB，默认隔离和具体加锁按版本与查询确认。

不要在事务中调用慢速支付或邮件 API，数据库回滚不能撤销外部副作用。

## 6. 防止库存超卖

```sql
UPDATE products
SET stock = stock - ?
WHERE id = ? AND stock >= ?;
```

检查受影响行数：0 表示商品不存在或库存不足。条件更新避免“两个请求都读到库存 1，然后都通过”的竞争窗口。

更复杂预占、超时释放和多仓库库存需要状态与对账，不能只靠 Java synchronized；它在多实例部署中不共享。

## 7. 动手任务：订单数据库与并发库存

1. 创建用户、商品、订单、明细和幂等键表。
2. 添加唯一、外键、非空和金额/库存约束。
3. 为用户订单查询设计复合索引并用 EXPLAIN 验证。
4. 使用条件 UPDATE 扣库存，检查影响行数。
5. 在一个事务中创建订单、明细、库存和幂等记录。
6. 使用两个并发事务测试最后一件库存最多一个成功。
7. 制造慢查询并优化，比较执行计划与真实延迟。

## 本章掌握检查

- 我用数据库约束保护关键业务，不只靠前端和 Java if。
- 我使用参数化查询和排序白名单。
- 我使用执行计划与真实负载评估索引。
- 我理解事务和隔离，外部调用不能随数据库回滚。
- 我使用条件原子更新或适当锁防止库存超卖。

## 下一章预告

下一章使用 MyBatis 映射这些数据库操作，重点掌握 Mapper、#{} 与 ${}、动态 SQL、分页和 N+1。
