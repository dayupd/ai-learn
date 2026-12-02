# SQLAlchemy 2.0、Session 与 Alembic 迁移

ORM 把表映射为 Python 类型，但不会替你理解 SQL。你仍需知道发出的查询、事务边界和约束；Alembic 则负责让数据库结构变化可追踪、可审查。

## 本章目标

1. 使用 DeclarativeBase、`Mapped` 和 `mapped_column` 定义模型。
2. 使用 `select`、Session 和显式事务读写数据。
3. 正确处理提交、回滚、异常和资源关闭。
4. 使用 Alembic 生成并审查迁移，不依赖生产 `create_all`。
5. 为数据库层编写真实约束和回滚测试。

## 1. 定义模型

```python
from datetime import datetime

from sqlalchemy import DateTime, ForeignKey, String
from sqlalchemy.orm import DeclarativeBase, Mapped, mapped_column


class Base(DeclarativeBase):
    pass


class User(Base):
    __tablename__ = "users"

    id: Mapped[int] = mapped_column(primary_key=True)
    email: Mapped[str] = mapped_column(String(320), unique=True, index=True)
    password_hash: Mapped[str] = mapped_column(String(255))


class Order(Base):
    __tablename__ = "orders"

    id: Mapped[int] = mapped_column(primary_key=True)
    user_id: Mapped[int] = mapped_column(ForeignKey("users.id"), index=True)
    total_cents: Mapped[int]
    status: Mapped[str] = mapped_column(String(20), default="draft")
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True))
```

模型只表达数据库结构，Pydantic schema 表达 API 输入输出，两者不要合并成“所有地方共用一个类”。

生产数据库还应添加金额、状态等检查约束；可在模型 `__table_args__` 或迁移中定义。

## 2. Engine 与 Session

```python
from sqlalchemy import create_engine
from sqlalchemy.orm import sessionmaker

engine = create_engine(DATABASE_URL, pool_pre_ping=True)
SessionLocal = sessionmaker(bind=engine, expire_on_commit=False)
```

Engine 管理连接池，Session 表示一次工作单元。不要把一个全局 Session 分享给所有请求；FastAPI 依赖应为每个请求创建并在结束关闭。

SQLite 的学习配置与 PostgreSQL 生产配置不同，线程参数、连接池和类型行为不能盲目照搬。

## 3. 查询与写入

```python
from sqlalchemy import select


def get_user_by_email(session, email: str):
    statement = select(User).where(User.email == email)
    return session.execute(statement).scalar_one_or_none()


def create_user(session, email: str, password_hash: str):
    user = User(email=email, password_hash=password_hash)
    session.add(user)
    session.commit()
    session.refresh(user)
    return user
```

`scalar_one_or_none` 假定最多一个结果，唯一约束保证这个假设；若数据库没有唯一性，就可能出现多个结果。

异常时：

```python
try:
    session.add(user)
    session.commit()
except Exception:
    session.rollback()
    raise
```

FastAPI 依赖或服务层可统一管理这个模式。不要捕获唯一冲突后返回含糊 500；可将已知冲突转成 409，同时保留内部日志。

## 4. 事务边界放在哪

推荐由服务层组织“一次业务操作”的事务，例如创建订单服务协调订单、明细和库存。

不要让每个微小函数都自行 `commit`：外层组合时可能出现前半部分已提交、后半部分失败，无法整体回滚。

函数可以接收同一个 Session 并参与外层事务；只有明确能独立提交的单位才自己提交。

## 5. Alembic 管理结构变化

基本流程：

```bash
python -m pip install alembic
alembic init migrations
alembic revision --autogenerate -m "create users and orders"
alembic upgrade head
```

配置中让 Alembic 使用 `Base.metadata` 和正确的数据库 URL。

**自动生成的迁移必须人工审查。** 它可能无法准确识别重命名、约束语义或数据迁移，也可能生成不符合预期的删除。

上线前：

- 在接近生产的数据库副本测试 upgrade。
- 涉及已有数据时编写数据迁移和必要的回填。
- 考虑旧代码与新结构短期共存的兼容性。
- 有备份与回滚方案；回滚代码不一定等于能安全 downgrade 数据。
- 生产禁止只靠 `Base.metadata.create_all()` 随意同步结构。

## 6. 数据库测试

至少测试：

- 唯一邮箱重复时失败并回滚。
- 外键引用不存在记录时失败。
- 服务异常时整组写入不留下半成品。
- 正常提交后重新查询结果。
- Alembic 从空库升级，以及从上一版本升级到当前。
- 关系加载是否出现 N+1。

使用 SQLite 可以快速测试部分逻辑，但并发、约束和 SQL 方言可能不同；关键行为应在实际生产数据库类型的测试实例验证。

## 7. 动手任务：用户与订单持久化层

1. 用 SQLAlchemy 定义用户、订单和订单明细模型。
2. 用请求级 Session 依赖管理生命周期。
3. 将提交边界放到创建用户、创建订单服务，而非路由。
4. 将唯一冲突转换成 409，未知异常回滚并记录。
5. 使用 Alembic 创建初始表和一次新增字段迁移。
6. 测试空库升级、重复邮箱、外键失败和事务回滚。
7. 打开 SQL 日志进行一次开发检查，找出并修复 N+1；日志中不记录真实密码或敏感参数。

## 本章掌握检查

- 我区分 ORM 模型和 API schema。
- 我每个请求独立使用 Session，不共享全局工作单元。
- 我的事务由业务操作统一控制，不在小函数中随意提交。
- 我会审查迁移，并测试真实数据库类型上的关键行为。
- 我知道 ORM 仍需要约束、索引、事务和查询性能知识。

## 下一章预告

下一章处理认证与授权：密码哈希、会话或令牌、HTTPS、Cookie、CORS、CSRF、限流和对象级权限，避免“能登录但没有安全边界”。
