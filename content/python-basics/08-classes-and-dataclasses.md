# 类、对象与 dataclass

类把相关数据和行为组织成对象，dataclass 则减少数据模型的重复代码。它们的价值在于表达业务概念和约束，而不是把所有字典都机械换成类。

## 本章目标

1. 区分类、实例、实例属性和方法。
2. 理解 `self`、`__init__` 和对象初始化。
3. 用公开方法保护业务规则，而不是让外部任意破坏状态。
4. 使用 `@dataclass` 定义清晰的数据模型，并正确处理可变默认值。
5. 根据需求在字典、dataclass、普通类和继承之间做选择。

## 1. 类与实例

```python
class Account:
    def __init__(self, owner, balance=0):
        if balance < 0:
            raise ValueError("初始余额不能为负")
        self.owner = owner
        self.balance = balance

    def deposit(self, amount):
        if amount <= 0:
            raise ValueError("存款金额必须大于 0")
        self.balance += amount
        return self.balance
```

创建两个实例：

```python
first = Account("小明", 100)
second = Account("小红", 200)
first.deposit(50)
```

`first` 和 `second` 是不同对象，各自拥有独立的 `balance`。

调用 `first.deposit(50)` 时，Python 会把 `first` 传给 `self`，所以方法才能知道当前操作哪个对象。定义实例方法时通常显式写出 `self`，调用时不需要手工再传一次。

`__init__` 负责初始化新实例，不是“创建并返回对象”的普通工厂函数。

## 2. 用方法保护业务规则

外部可以直接写 `account.balance = -999`，所以上述示例还没有真正封装。可以把内部属性命名为 `_balance`，并提供只读属性：

```python
class Account:
    def __init__(self, owner, balance=0):
        if balance < 0:
            raise ValueError("初始余额不能为负")
        self.owner = owner
        self._balance = balance

    @property
    def balance(self):
        return self._balance

    def deposit(self, amount):
        if amount <= 0:
            raise ValueError("存款金额必须大于 0")
        self._balance += amount
        return self._balance

    def withdraw(self, amount):
        if amount <= 0:
            raise ValueError("取款金额必须大于 0")
        if amount > self._balance:
            raise ValueError("余额不足")
        self._balance -= amount
        return self._balance
```

单下划线表示内部使用约定，不是绝对安全权限。真正的重点是通过接口表达约束；仍有人故意绕过约定时，不能把它当安全边界。

金额实战应使用整数分或 `Decimal`，这里使用数字只为展示对象状态。

## 3. 实例属性与类属性

```python
class User:
    category = "普通用户"  # 类属性，由类共享

    def __init__(self, name):
        self.name = name   # 实例属性
```

不要在类体中放共享可变列表作为所有实例的数据：

```python
class BadUser:
    items = []  # 所有实例默认共享，容易意外串数据
```

每个实例独立的列表应在 `__init__` 创建，dataclass 中使用 `default_factory`。

## 4. dataclass：减少数据模型样板

```python
from dataclasses import dataclass

@dataclass
class Expense:
    category: str
    amount_cents: int
    note: str = ""

    def __post_init__(self):
        if self.amount_cents < 0:
            raise ValueError("金额不能为负")
```

dataclass 会根据字段生成 `__init__`、便于阅读的 `repr` 和默认相等比较等。`__post_init__` 可在生成初始化完成后执行校验。

使用：

```python
item = Expense(category="餐饮", amount_cents=1250, note="午餐")
print(item)
```

字段类型提示让编辑器和读者知道数据形状；运行时校验仍由你显式编写。

### 可变字段使用 `default_factory`

```python
from dataclasses import dataclass, field

@dataclass
class ShoppingList:
    owner: str
    items: list[str] = field(default_factory=list)
```

每次创建实例都会调用 `list` 得到新列表。不能直接写 `items: list[str] = []`，dataclass 会拒绝这种共享可变默认值。

## 5. `__str__` 与业务行为

```python
@dataclass
class Expense:
    category: str
    amount_cents: int

    @property
    def amount_yuan(self) -> float:
        return self.amount_cents / 100

    def __str__(self):
        return f"{self.category}：{self.amount_cents / 100:.2f} 元"
```

`__str__` 负责可读展示；金额计算和校验仍应由业务函数或方法负责。不要把保存文件、请求网络等隐藏副作用塞进 `__str__`。

## 6. 什么时候用什么

- 临时、动态字段、简单 JSON 数据：字典足够。
- 字段固定、需要类型提示和可读输出：dataclass。
- 对象有状态约束和业务动作：普通类或 dataclass 加方法。
- 多个类确实共享“是一个”关系：考虑继承；否则优先组合。
- 只有一组相关计算，没有对象状态：普通函数即可，不必创建类。

面向对象的目标是减少复杂度，而不是增加类名数量。

## 7. 动手任务：图书借阅模型

实现：

1. `Book` dataclass：ISBN、书名、作者、是否借出。
2. `Member` dataclass：会员编号、姓名、已借 ISBN 列表，列表使用 `default_factory`。
3. `Library` 普通类：内部保存图书字典。
4. `borrow(isbn, member)`：处理图书不存在、已借出、重复借阅。
5. `return_book(isbn, member)`：处理未借这本书的情况。
6. 所有修改都通过方法完成，并写清异常或返回约定。
7. 测试两个会员互不影响，以及同一本书不能同时借给两人。

## 本章掌握检查

- 我能区分类、实例和 `self`。
- 我会让对象初始化后处于有效状态，并保护关键业务规则。
- 我知道类中的可变列表可能被所有实例共享。
- 我会用 dataclass 和 `default_factory` 建立数据模型。
- 我不会为了面向对象而给纯计算逻辑强行建类。

## 下一章预告

下一章学习推导式、生成器、装饰器和上下文管理器，用 Python 的特色能力减少样板代码，同时保持可读性和资源安全。
