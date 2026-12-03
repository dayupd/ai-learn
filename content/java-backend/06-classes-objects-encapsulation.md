# 类、对象、封装与构造器

类定义对象的数据和行为，对象是运行时的具体实例。封装不是“所有字段都生成 getter/setter”，而是让对象自己维护有效状态，减少外部任意破坏。

## 本章目标

1. 定义类、创建实例并理解对象引用。
2. 使用构造器和 `this` 建立有效对象。
3. 使用 private 字段和公开方法保护业务规则。
4. 区分实例成员与 static 类成员。
5. 理解包、访问控制、equals/hashCode 和不可变设计。

## 1. 定义类与创建对象

```java
public class Book {
    private final String isbn;
    private String title;

    public Book(String isbn, String title) {
        if (isbn == null || isbn.isBlank()) {
            throw new IllegalArgumentException("ISBN 不能为空");
        }
        this.isbn = isbn;
        this.title = title;
    }

    public String getIsbn() {
        return isbn;
    }

    public void rename(String title) {
        if (title == null || title.isBlank()) {
            throw new IllegalArgumentException("书名不能为空");
        }
        this.title = title;
    }
}
```

使用：

```java
Book book = new Book("978-1", "Java 入门");
book.rename("Java 工程实战");
```

`new Book(...)` 创建实例，`book` 保存引用。`isbn` 是 final，对象创建后不能重新绑定；`title` 通过受控方法修改。

## 2. 构造器与 this

构造器名与类名相同，没有返回类型。`this.isbn = isbn` 中左侧是当前对象字段，右侧是构造器参数。

可以提供多个构造器：

```java
public Book(String isbn) {
    this(isbn, "未命名");
}
```

`this(...)` 调用同类另一个构造器，避免重复校验。它必须作为构造器中的第一条语句。

构造器应让对象一创建就有效，不要要求调用者必须再调用一次 `init()` 才能使用。

## 3. 封装业务约束

以整数分保存账户余额：

```java
public class Account {
    private final String owner;
    private long balanceCents;

    public Account(String owner) {
        this.owner = owner;
        this.balanceCents = 0;
    }

    public void deposit(long amountCents) {
        if (amountCents <= 0) {
            throw new IllegalArgumentException("存款金额必须大于 0");
        }
        balanceCents = Math.addExact(balanceCents, amountCents);
    }

    public void withdraw(long amountCents) {
        if (amountCents <= 0 || amountCents > balanceCents) {
            throw new IllegalArgumentException("金额非法或余额不足");
        }
        balanceCents -= amountCents;
    }

    public long getBalanceCents() {
        return balanceCents;
    }
}
```

外部不能直接写 `balanceCents = -100`。Math.addExact 在溢出时抛出 ArithmeticException，避免余额悄悄变负。

不要额外提供 `setBalanceCents`，否则封装规则就失效。

## 4. 实例成员与 static 成员

```java
class User {
    private static int createdCount = 0;
    private final String name;

    User(String name) {
        this.name = name;
        createdCount++;
    }
}
```

`name` 每个实例独立，`createdCount` 由类共享。static 状态在多线程下可能有竞争，不能认为简单 `++` 就线程安全。

工具方法可 static；依赖具体对象状态的业务方法应是实例方法。不要为了从 main 调用方便，把所有字段和方法都 static。

## 5. 访问控制与包

| 修饰符 | 大致范围 |
|---|---|
| private | 当前类 |
| 默认（不写） | 同包 |
| protected | 同包及特定子类场景 |
| public | 所有可访问位置 |

包用于组织代码，例如 `com.example.orders`。目录结构与包名对应。

默认优先 private，公开真正需要的接口。public 字段会让调用者绕过业务规则，也给后续重构造成困难。

## 6. 引用、复制与不可变

```java
Account first = new Account("小明");
Account second = first;
second.deposit(100);
```

first 和 second 指向同一对象，余额都会看到 100 分。这不是复制对象。

不可变对象可通过 private final 字段、不提供修改方法、对可变输入做防御性复制来实现。不可变对象更容易共享和推理，尤其在线程环境。

## 7. equals 与 hashCode

默认 Object.equals 通常比较引用。若业务按 ISBN 判断同一本书，应重写 equals；同时重写 hashCode，保证相等对象具有相同哈希，否则 HashSet/HashMap 行为会错误。

用于哈希键的对象字段最好不可变。对象作为键后修改参与 equals/hashCode 的字段，会导致查找困难。

IDE 可生成方法，但必须检查字段选择是否符合业务身份，不是所有字段都该参与相等。

## 8. 动手任务：银行账户与图书模型

1. 完善 Account，包含存款、取款、只读余额和溢出保护。
2. 创建两个独立账户，验证互不影响；再创建引用别名，观察共享对象。
3. 为 Book 按 ISBN 实现 equals/hashCode，并解释字段选择。
4. 将可变集合字段做防御性复制，避免外部绕过封装。
5. 使用 static 保存实例创建计数，并说明多线程下为什么不安全。
6. 测试负数、余额不足、空 ISBN、重命名和对象相等。
7. 尝试从外部直接修改余额，确认编译器阻止。

## 本章掌握检查

- 我能区分类、对象和引用，理解 new 与构造器。
- 我使用 this 和构造器建立完整有效对象。
- 我通过私有字段和业务方法保护状态，不机械生成 setter。
- 我理解 static 共享状态及并发风险。
- 我能正确设计 equals/hashCode，并理解不可变与防御性复制。

## 下一章预告

下一章学习继承、多态、抽象类、接口、record、sealed 类型和模式匹配，并理解为什么组合常比继承更合适。
