# 继承、多态、接口与现代 Java 类型

继承表达稳定的“是一个”关系，多态让同一接口处理不同实现。Java 21 还提供 record、sealed 类型和模式匹配，用更明确的数据与类型层次减少样板，但它们不应替代良好领域建模。

## 本章目标

1. 使用 extends、super、方法重写和多态。
2. 区分接口与抽象类，避免过深继承。
3. 理解组合、`final` 和里氏替换的基本约束。
4. 使用 record 表达不可变数据载体。
5. 使用 sealed 类型与模式匹配处理有限类型集合。

## 1. 继承与构造顺序

```java
class Animal {
    private final String name;

    Animal(String name) {
        this.name = name;
    }

    String getName() {
        return name;
    }
}

class Dog extends Animal {
    Dog(String name) {
        super(name);
    }
}
```

子类构造器必须先完成父类初始化，`super(name)` 调用父类构造器。父类没有无参构造器时，子类不能依赖自动调用。

继承会暴露父类结构和行为，层级越深越难维护。若只是复用代码，优先组合。

## 2. 方法重写与多态

```java
interface PaymentMethod {
    String pay(long amountCents);
}

class WalletPayment implements PaymentMethod {
    @Override
    public String pay(long amountCents) {
        if (amountCents <= 0) {
            throw new IllegalArgumentException("金额必须大于 0");
        }
        return "钱包支付 " + amountCents + " 分（模拟）";
    }
}

class CardPayment implements PaymentMethod {
    @Override
    public String pay(long amountCents) {
        if (amountCents <= 0) {
            throw new IllegalArgumentException("金额必须大于 0");
        }
        return "银行卡支付 " + amountCents + " 分（模拟）";
    }
}
```

使用：

```java
PaymentMethod method = new WalletPayment();
String result = method.pay(1250);
```

编译时类型是 PaymentMethod，运行时根据实际对象调用实现。`@Override` 让编译器检查签名，避免把重写写成重载。

支付示例只是模拟，真实支付需要订单、事务、幂等和外部状态，不是返回字符串就成功。

## 3. 接口与抽象类

- 接口：描述能力和契约，一个类可实现多个接口。
- 抽象类：可保存共享字段、构造器和部分实现，适合紧密相关父子类型。
- 默认方法：为接口提供兼容实现，但不要塞入大量业务状态。

如果类型之间不是稳定“是一个”关系，不要继承。例如 Order 使用 PaymentMethod，应该组合，而不是让 Order 继承 PaymentMethod。

## 4. final 与里氏替换意识

`final` 类禁止继承，`final` 方法禁止重写，`final` 引用字段不能重新赋值。

子类不能破坏父类契约。例如父类方法接受所有正数，子类却随意拒绝大部分正数，调用者就会意外失败。设计继承时检查前置条件、后置条件和异常约定。

不要为了测试方便随意去掉 final 或扩大访问权限；优先面向接口注入依赖。

## 5. record：简洁数据载体

```java
public record Money(long cents) {
    public Money {
        if (cents < 0) {
            throw new IllegalArgumentException("金额不能为负");
        }
    }
}
```

record 自动生成构造器、访问器 `cents()`、equals/hashCode/toString 等，字段默认 private final。

紧凑构造器用于校验，不需要重复写参数赋值。record 适合 DTO、值对象和不可变结果，不适合需要频繁变化状态的业务实体。

record 的不可变是浅层的：若字段是可变 List，列表内容仍可修改，需要防御性复制或使用不可变集合。

## 6. sealed 类型与模式匹配

```java
sealed interface PaymentResult permits PaymentSuccess, PaymentFailure {}

record PaymentSuccess(String transactionId) implements PaymentResult {}
record PaymentFailure(String code, String message) implements PaymentResult {}
```

sealed 限制允许实现类型，适合“结果只有成功/失败”等有限集合。

```java
String message = switch (result) {
    case PaymentSuccess success -> "成功：" + success.transactionId();
    case PaymentFailure failure -> "失败：" + failure.message();
};
```

编译器可检查模式覆盖，新增结果类型时更容易发现遗漏。空值和具体语法仍需按 Java 21 规则处理。

不要把所有类都 sealed；只有类型集合确实封闭且希望编译器帮助时使用。

## 7. 组合优先

```java
class Order {
    private final PaymentMethod paymentMethod;

    Order(PaymentMethod paymentMethod) {
        this.paymentMethod = paymentMethod;
    }

    String checkout(long amountCents) {
        return paymentMethod.pay(amountCents);
    }
}
```

Order 通过组合使用支付方式，可替换实现、容易测试，也不会继承无关字段。

继承、多态、record 和 sealed 的目的都是让模型更准确，而不是增加类型数量。

## 8. 动手任务：可扩展支付模型

1. 定义 PaymentMethod 接口和两种模拟实现。
2. 使用 @Override、构造器注入和统一金额校验。
3. 编写 checkout 服务，只依赖接口，不判断具体类。
4. 定义 sealed PaymentResult 和成功/失败 record，使用 switch 处理。
5. 为 Money record 添加非负校验，并处理可变字段的防御性复制。
6. 测试非法金额、不同实现、未知结果类型和替换实现。
7. 写出一个不应该使用继承的反例，并改为组合。

## 本章掌握检查

- 我理解 super、构造顺序、@Override 和运行时多态。
- 我能根据契约与共享状态选择接口或抽象类。
- 我不会让子类破坏父类约定，也不会为复用代码滥用继承。
- 我能使用 record 和 sealed 表达不可变数据与有限结果。
- 我优先组合，并能通过接口替换实现。

## 下一章预告

基础面向对象完成后，下一章进入集合框架：List/Set/Map、ArrayList/LinkedList、HashMap、排序与迭代器。
