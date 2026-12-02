# FastAPI：请求、响应模型与依赖注入

FastAPI 利用 Python 类型提示处理参数解析、数据校验和 OpenAPI 文档。框架能减少样板，但业务规则、权限和事务仍由你设计。

## 本章目标

1. 创建 FastAPI 应用并运行开发服务器。
2. 区分路径参数、查询参数和请求体。
3. 使用 Pydantic 模型分离输入、输出和内部数据。
4. 使用依赖注入提供数据库会话或当前用户。
5. 拆分 Router，并正确选择同步或异步处理 IO。

## 1. 最小应用

```bash
python -m pip install fastapi uvicorn pydantic
```

```python
# main.py
from fastapi import FastAPI

app = FastAPI(title="Book API")


@app.get("/health")
def health():
    return {"status": "ok"}
```

运行：

```bash
uvicorn main:app --reload
```

`main:app` 表示 `main.py` 中的 `app` 对象。`--reload` 适合开发，不应作为完整生产部署方案。

访问 `/docs` 查看自动文档。文档来自代码中的模型和类型，但生产环境是否公开文档要按安全与使用需求决定。

## 2. 路径、查询与请求体

```python
from pydantic import BaseModel, Field


class BookCreate(BaseModel):
    title: str = Field(min_length=1, max_length=200)
    price_cents: int = Field(ge=0)


class BookPublic(BaseModel):
    id: int
    title: str
    price_cents: int


@app.post("/books", response_model=BookPublic, status_code=201)
def create_book(book: BookCreate):
    # 示例只展示参数；实际项目应调用业务层并保存数据库
    return BookPublic(id=1, title=book.title, price_cents=book.price_cents)


@app.get("/books/{book_id}", response_model=BookPublic)
def get_book(book_id: int):
    ...


@app.get("/books")
def list_books(limit: int = 20, offset: int = 0):
    ...
```

`book_id` 来自路径，`limit/offset` 来自查询，`book` 来自 JSON Body。应给分页设置 `le` 等限制，而不是允许无限大。

`...` 是语法占位，不是完成业务；实际函数必须查询或抛出明确异常。

## 3. 输入模型与输出模型分离

数据库记录可能包含密码哈希、内部成本或删除标记，不能直接作为响应返回。

```python
class UserCreate(BaseModel):
    email: str
    password: str = Field(min_length=12)


class UserPublic(BaseModel):
    id: int
    email: str
```

`UserCreate` 接收密码，`UserPublic` 不包含密码或密码哈希。`response_model` 提供额外输出约束，但不能代替在业务层避免敏感字段。

更新模型可用可选字段，并在服务层区分“未提供”和“显式传 null”。Pydantic 的 `model_dump(exclude_unset=True)` 可保留这次实际提供的字段。

## 4. 依赖注入

```python
from dataclasses import dataclass

from fastapi import Depends


@dataclass
class CurrentUser:
    id: int
    role: str


def get_current_user() -> CurrentUser:
    # 真实项目从经过验证的会话或令牌获取，不接受客户端自报 ID
    return CurrentUser(id=1, role="user")


@app.get("/me")
def read_me(user: CurrentUser = Depends(get_current_user)):
    return user
```

需要导入 `Depends`。真实项目依赖常用于数据库 Session、配置、认证和权限。依赖函数不应信任请求 Body 中自称的用户 ID。

依赖中的生成器可在请求结束后关闭资源：

```python
def get_session():
    session = SessionLocal()
    try:
        yield session
    finally:
        session.close()
```

提交、回滚和业务事务边界要明确，不能只依赖 `close` 帮你决定何时提交。

## 5. Router 与项目结构

```text
app/
├── main.py
├── api/
│   ├── books.py
│   └── users.py
├── core/
│   └── config.py
├── models.py
├── schemas.py
└── services/
    └── books.py
```

```python
# api/books.py
from fastapi import APIRouter

router = APIRouter(prefix="/books", tags=["books"])
```

主应用 `app.include_router(router)`。路由负责 HTTP 转换，服务层负责业务，数据库层负责持久化，避免巨型 `main.py`。

## 6. `async` 不是自动加速

数据库驱动、HTTP 客户端或文件操作如果是同步阻塞的，放进 `async def` 仍可能阻塞事件循环。

- 使用真正异步驱动和异步库时，`async def` 才能发挥协作式 IO 优势。
- 普通同步库可使用 `def` 路由，让框架按机制处理，或显式使用线程池。
- CPU 密集计算不会因为 `async` 变快，应考虑进程、任务系统或优化算法。

不要为了追求形式把所有函数改成 `async`。

## 7. 动手任务：内存版图书 API

实现：

1. `POST /books` 创建，201 返回 `BookPublic`。
2. `GET /books/{id}` 查询，不存在返回 404。
3. `GET /books` 分页，限制 `limit` 范围并排序。
4. `PATCH /books/{id}` 局部更新，区分未提供字段。
5. `DELETE` 删除草稿图书，已上架图书返回 409。
6. 输入和输出模型分离，价格使用整数分。
7. 用 `/docs` 和 curl 验证所有状态码。

内存版只用于学习，重启会丢数据；下一章开始使用数据库约束和事务。

## 本章掌握检查

- 我能区分路径、查询和 Body 参数。
- 我不会把密码哈希或内部字段直接暴露到响应。
- 我能用依赖管理资源和身份，而不信任客户端自报身份。
- 我的路由、业务和存储职责分离。
- 我知道 `async` 不能让同步阻塞库自动变异步。

## 下一章预告

内存列表无法保证重启、并发和唯一性。下一章学习关系模型、SQL 约束、索引和事务，让数据完整性由数据库真正保障。
