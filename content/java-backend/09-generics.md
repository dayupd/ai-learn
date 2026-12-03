# 泛型、类型擦除与 PECS

泛型把类型错误提前到编译期，让集合和工具方法不必使用 Object 加大量强制转换。难点通常不在 `<T>`，而在通配符和类型擦除后的运行限制。

## 本章目标

1. 定义泛型类、泛型接口和泛型方法。
2. 理解类型参数不能使用基本类型及类型擦除。
3. 使用有界类型参数约束能力。
4. 掌握 `? extends`、`? super` 和 PECS。
5. 避免泛型数组、错误通配符和不安全强制转换。

## 1. 泛型类

```java
public class Box<T> {
    private final T value;

    public Box(T value) {
        this.value = value;
    }

    public T getValue() {
        return value;
    }
}
```

使用：

```java
Box<String> text = new Box<>("hello");
Box<Integer> number = new Box<>(42);
String value = text.getValue();
```

编译器知道取出的值是 String，无需强制转换。`Box<String>` 和 `Box<Integer>` 使用同一个泛型类定义，但不能互相赋值。

类型参数使用包装类型：`List<Integer>`，不能写 `List<int>`。

## 2. 泛型方法与有界类型

```java
static <T> T first(List<T> values) {
    if (values.isEmpty()) {
        throw new IllegalArgumentException("列表不能为空");
    }
    return values.get(0);
}
```

方法前面的 `<T>` 声明类型参数。可限制能力：

```java
static <T extends Number> double sum(List<T> values) {
    double total = 0;
    for (T value : values) {
        total += value.doubleValue();
    }
    return total;
}
```

`T extends Number` 表示 T 必须是 Number 或子类型，因此可调用 doubleValue。注意 double 累计可能有精度问题，这里只展示类型约束。

## 3. 泛型不具有父子协变

```java
List<Integer> integers = new ArrayList<>();
// List<Number> numbers = integers; // 编译错误
```

虽然 Integer 是 Number 子类，但 `List<Integer>` 不是 `List<Number>` 子类型。否则就可能向整数列表加入 Double，破坏类型安全。

数组则不同：Integer[] 可赋值给 Number[]，运行时写入错误类型会抛 ArrayStoreException。泛型选择更严格的编译期安全。

## 4. `? extends`：读取生产者

```java
static double sumNumbers(List<? extends Number> values) {
    double total = 0;
    for (Number value : values) {
        total += value.doubleValue();
    }
    return total;
}
```

可接受 `List<Integer>`、`List<Double>`。但不能安全地向其中加入 Integer，因为实际列表可能是 Double：

```java
// values.add(1); // 编译错误
```

`? extends T` 适合主要读取 T 的生产者。

## 5. `? super`：写入消费者

```java
static void addIntegers(List<? super Integer> target) {
    target.add(1);
    target.add(2);
}
```

可接受 `List<Integer>`、`List<Number>`、`List<Object>`。读取时只能安全当 Object，除非进行其他类型检查。

PECS：**Producer Extends，Consumer Super**。输入主要提供数据用 extends，主要接收数据用 super。不要机械叠加通配符；调用者不需要这种灵活性时直接具体类型更清晰。

## 6. 类型擦除及运行限制

泛型主要在编译期提供类型安全，编译后许多类型参数会被擦除为边界或 Object，并插入必要转换。

因此不能：

```java
// new T[];             // 不能直接创建泛型数组
// if (value instanceof List<String>) // 不能这样检查参数化类型
```

也不能通过相同擦除参数声明两个仅泛型不同的重载。

需要保留精确运行类型时，可显式传递 `Class<T>` 或使用合适类型令牌，但要控制复杂度。

## 7. 常见误区

- 用原始类型 `List` 消除警告：会丢失类型安全，应修复泛型。
- 用 `@SuppressWarnings("unchecked")` 掩盖所有问题：只应在证明安全且最小范围使用。
- 所有地方都写 `?`：会降低可读性，通配符应服务明确协变/逆变需求。
- 把泛型当运行时模板代码生成：Java 泛型与 C++ 模板机制不同。

## 8. 动手任务：通用集合工具

1. 实现 `Box<T>` 和 `first(List<T>)`。
2. 实现 `<T extends Number> sum(List<T>)`，测试 Integer 和 Double。
3. 编写读取数字的 `? extends Number` 方法，解释为何不能 add。
4. 编写接收整数的 `? super Integer` 方法，解释读取类型。
5. 实现 `copy(List<? super T> destination, List<? extends T> source)`。
6. 测试 List<Integer> 不能赋给 List<Number>，以及 copy 的合法调用。
7. 解释为什么不能直接 `new T[10]`，并给出不牺牲类型安全的替代方案。

## 本章掌握检查

- 我能定义泛型类和泛型方法，并使用包装类型。
- 我理解 Integer 是 Number 子类，但 List<Integer> 不是 List<Number> 子类。
- 我能用 PECS 选择 extends 和 super。
- 我理解类型擦除及泛型数组、instanceof 的限制。
- 我不通过原始类型或大范围 suppress warnings 隐藏类型问题。

## 下一章预告

下一章学习异常体系和资源管理：Checked/Unchecked、try-with-resources、自定义异常、异常链和失败恢复。
