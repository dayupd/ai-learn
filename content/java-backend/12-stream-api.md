# Stream API：惰性求值、收集与并行风险

Stream 用声明式管道处理集合：描述转换、筛选和汇总，而不是手写所有循环。它不是集合，也不保存元素；中间操作只有遇到终止操作才真正执行。

## 本章目标

1. 区分中间操作、终止操作和惰性求值。
2. 使用 map、filter、sorted、reduce 和 collect。
3. 使用 groupingBy、mapping 和 joining 生成业务结果。
4. 避免在 Stream 中修改外部状态和重复消费流。
5. 理解并行流不是默认优化，并保持代码可读。

## 1. Stream 管道

```java
List<String> names = List.of("Ann", "Bob", "Alexander");

List<String> result = names.stream()
    .filter(name -> name.length() >= 3)
    .map(String::toUpperCase)
    .sorted()
    .toList();
```

- `filter/map/sorted` 是中间操作。
- `toList` 是终止操作。
- Stream 只能消费一次，终止后再次使用会抛 IllegalStateException。

`toList()` 返回的集合可修改性与旧版 `Collectors.toList()` 不应混为一谈；需要继续修改时显式创建 ArrayList。

## 2. map、filter 与 flatMap

```java
record Order(long amountCents, String category) {}

List<Order> orders = List.of(
    new Order(1250, "餐饮"),
    new Order(800, "交通"),
    new Order(3000, "餐饮")
);

long total = orders.stream()
    .mapToLong(Order::amountCents)
    .sum();
```

`mapToLong` 避免不必要的装箱，并直接得到 sum。

flatMap 用于把“每个元素产生一个流”展平：

```java
List<List<String>> nested = List.of(
    List.of("A", "B"),
    List.of("C")
);
List<String> flat = nested.stream().flatMap(Collection::stream).toList();
```

如果 flatMap 嵌套过深，普通循环可能更清楚。

## 3. reduce 与统计

```java
long totalCents = orders.stream()
    .map(Order::amountCents)
    .reduce(0L, Long::sum);
```

reduce 有初始值，因此空流返回 0。若业务上“没有订单”不应等同总金额 0，需要先判断或使用明确结果类型。

整数统计：

```java
LongSummaryStatistics stats = orders.stream()
    .mapToLong(Order::amountCents)
    .summaryStatistics();
```

可读取 count、min、max、sum 和 average，空流 average 返回 0 的实现约定不一定等于业务客单价，应单独处理。

## 4. Collectors 分组与收集

按分类汇总：

```java
Map<String, Long> byCategory = orders.stream()
    .collect(Collectors.groupingBy(
        Order::category,
        Collectors.summingLong(Order::amountCents)
    ));
```

按名称连接：

```java
String namesText = names.stream()
    .sorted()
    .collect(Collectors.joining(", "));
```

`groupingBy` 返回 Map，不保证所有实现的遍历顺序；需要稳定报告顺序时使用指定 Map 或后续排序。

不要在 collector 中随意修改输入对象，优先产生新结果。

## 5. 惰性求值与短路

```java
Optional<String> found = names.stream()
    .filter(name -> {
        System.out.println("检查 " + name);
        return name.startsWith("A");
    })
    .findFirst();
```

filter 只有在终止操作执行时才运行，`findFirst` 找到后可能短路，不必检查全部元素。

这里的打印只用于观察。真实处理中不要在 filter 内产生数据库写入等副作用，因为短路和并行都会改变执行次数。

## 6. 不要用 Stream 做所有事

复杂多状态更新、多个提前退出和大量异常处理，普通循环更易读：

```java
for (Order order : orders) {
    if (!order.category().equals("餐饮")) continue;
    // 多步明确业务处理
}
```

Stream 适合清晰转换和聚合，不是“函数式越复杂越高级”。

并行流：

```java
orders.parallelStream()...
```

并行使用共享资源和线程池，可能增加开销、改变副作用顺序，且对阻塞 IO 不一定合适。小集合不要默认并行，必须使用无共享可变状态操作并通过基准测试。

## 7. 动手任务：订单分析管道

1. 使用 Stream 计算订单总额、分类汇总和平均订单金额。
2. 使用 filter/map/sorted 生成指定分类的高额订单报告。
3. 使用 groupingBy 和 joining 生成可读结果。
4. 使用 findFirst 展示短路与惰性求值，不在其中产生副作用。
5. 将同一逻辑分别写成 Stream 和普通循环，选择可读版本。
6. 测试空订单、单订单、重复分类和金额溢出风险。
7. 不默认并行；如尝试 parallelStream，必须测量并说明线程与副作用约束。

## 本章掌握检查

- 我理解 Stream 不保存元素，中间操作惰性执行且只能消费一次。
- 我能使用 map/filter/flatMap/reduce 和数值 Stream。
- 我能用 groupingBy、joining 等收集业务结果。
- 我不会在 Stream 中隐藏副作用或重复消费。
- 我不滥用复杂 Stream 和 parallelStream，能选择普通循环。

## 下一章预告

下一章处理真实业务常见类型：BigDecimal 金额、java.time 日期时区和 Optional 空结果。
