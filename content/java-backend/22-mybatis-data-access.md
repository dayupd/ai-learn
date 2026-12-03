# MyBatis：Mapper、动态 SQL、分页与 N+1

MyBatis 让你明确控制 SQL，同时通过 Mapper 和结果映射减少 JDBC 样板。它适合需要精细 SQL 的项目，但也要求你理解参数、安全和事务。

## 本章目标

1. 使用 Mapper 接口、XML 和 resultMap 映射数据。
2. 区分 `#{}` 与 `${}` 的安全边界。
3. 使用动态 SQL、批量操作和明确分页。
4. 识别 N+1 查询和映射性能问题。
5. 将事务放在服务层，不在 Mapper 中随意提交。

## 1. Mapper 接口

```java
public interface OrderMapper {
    OrderEntity findByIdAndUserId(
        @Param("id") long id,
        @Param("userId") long userId
    );

    List<OrderEntity> findPageByUserId(
        @Param("userId") long userId,
        @Param("limit") int limit,
        @Param("offset") int offset
    );

    int insert(OrderEntity order);
}
```

查询把 id 和 userId 一起放入条件，防止越权读取他人订单。Mapper 只负责持久化，不处理 HTTP 和权限身份来源。

返回 Optional 或 null 的约定要统一；找不到订单由服务层转换为业务异常。

## 2. XML 映射

```xml
<mapper namespace="com.example.orders.OrderMapper">
    <resultMap id="OrderMap" type="com.example.orders.OrderEntity">
        <id property="id" column="id"/>
        <result property="totalCents" column="total_cents"/>
        <result property="createdAt" column="created_at"/>
    </resultMap>

    <select id="findByIdAndUserId" resultMap="OrderMap">
        SELECT id, user_id, status, total_cents, created_at
        FROM orders
        WHERE id = #{id}
          AND user_id = #{userId}
    </select>
</mapper>
```

显式 resultMap 让数据库列与 Java 字段关系可审查。自动映射可简化，但字段变化和 NULL 行为需要测试。

不要 SELECT *，只取需要列，避免大字段和敏感列进入应用。

## 3. `#{}` 与 `${}`

- `#{}`：预编译参数，绑定数据值，防止 SQL 注入。
- `${}`：直接文本替换，适合极少量受控 SQL 结构，不可信输入绝不能使用。

```xml
WHERE category = #{category}
ORDER BY ${orderByClause}
```

`orderByClause` 若使用 `${}`，只能来自服务端固定映射：

```java
Map.of("createdAt", "created_at DESC, id DESC")
```

用户传 createdAt，服务端选择固定字符串；不能直接把用户原文放进去。

## 4. 动态 SQL

```xml
<select id="search" resultMap="OrderMap">
    SELECT id, user_id, status, total_cents, created_at
    FROM orders
    <where>
        <if test="userId != null">
            AND user_id = #{userId}
        </if>
        <if test="status != null">
            AND status = #{status}
        </if>
    </where>
    ORDER BY created_at DESC, id DESC
    LIMIT #{limit} OFFSET #{offset}
</select>
```

动态条件要限制空条件是否会查全表，以及 limit 最大值。管理接口无筛选全表导出是高风险操作。

批量插入使用 foreach 时注意 SQL 长度、事务、驱动 rewrite 参数和失败回滚，不要一万条一批盲目执行。

## 5. 分页与排序

页码分页简单，但深分页 OFFSET 可能扫描和丢弃大量行。数据持续变化时游标分页：

```sql
WHERE (created_at, id) < (?, ?)
ORDER BY created_at DESC, id DESC
LIMIT ?
```

具体元组比较语法按 MySQL 版本验证。游标需签名或校验，避免客户端任意修改排序条件。

无论页码或游标都要稳定排序、有界页大小和空结果处理。

## 6. N+1 查询

先查 100 个订单，再为每个订单查询用户，会产生 101 条 SQL。解决：

- 一条 JOIN 查询所需字段。
- 使用批量 IN 查询后在内存组装。
- 按关联映射能力谨慎使用 collection。
- 打开开发 SQL 日志观察真实数量。

连接可能产生重复明细，金额汇总要核对行粒度。日志不能记录真实密码和敏感参数。

## 7. 事务边界

创建订单服务使用 `@Transactional`，让订单、明细、库存和幂等记录在同一事务。

Mapper 不应每个方法自行提交，否则服务组合时无法整体回滚。事务传播、自调用和回滚规则在后续章节详细学习。

## 8. 动手任务：订单 MyBatis 持久化层

1. 实现按 ID 和所有者查询、分页、创建和状态更新 Mapper。
2. 使用 resultMap 显式映射金额和时间。
3. 所有值使用 #{}，排序字段通过白名单生成。
4. 使用动态 SQL 支持可选状态和分类筛选，并限制空条件全表。
5. 修复一个订单用户关联的 N+1，使用 JOIN 或批量查询。
6. 在 OrderService 统一事务，Mapper 不自行提交。
7. 测试非法排序、空页、重复创建、他人订单和事务失败回滚。

## 本章掌握检查

- 我能使用 Mapper、XML 和 resultMap 明确映射。
- 我使用 #{} 绑定数据，绝不把不可信输入交给 ${}。
- 我的动态 SQL 有范围、分页和最大限制。
- 我能识别并修复 N+1，且核对连接后的行粒度。
- 我的事务由服务层统一控制，不在 Mapper 中分散提交。

## 下一章预告

下一章学习 Spring Security：密码哈希、认证、会话或 Token、CSRF/CORS、对象权限和限流。
