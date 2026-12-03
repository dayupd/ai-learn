# BigDecimal、java.time 与 Optional

金额、日期和空结果是业务代码最常见的细节。用 double 累计金额、用本地时间跨时区比较、把 Optional 当字段任意传播，都会产生隐蔽错误。

## 本章目标

1. 使用 BigDecimal 进行精确十进制计算和明确舍入。
2. 理解 equals 与 compareTo 在 BigDecimal 上的差异。
3. 使用 LocalDate、LocalDateTime、Instant、Duration 和时区。
4. 使用 Optional 表达可能缺失的返回值。
5. 避免 orElse 提前执行、null 与 Optional 混用和时区假设。

## 1. BigDecimal 从字符串创建

```java
import java.math.BigDecimal;

BigDecimal first = new BigDecimal("0.10");
BigDecimal second = new BigDecimal("0.20");
BigDecimal total = first.add(second);
System.out.println(total); // 0.30
```

不要 `new BigDecimal(0.1)`，double 参数已经包含二进制近似，无法恢复原本十进制值。

加减乘：

```java
BigDecimal price = new BigDecimal("19.90");
BigDecimal count = BigDecimal.valueOf(3);
BigDecimal subtotal = price.multiply(count);
```

BigDecimal.valueOf 适合已知 long/double 值，但输入若来自用户优先字符串。

## 2. 除法必须考虑舍入

```java
BigDecimal result = price.divide(
    new BigDecimal("3"),
    2,
    RoundingMode.HALF_UP
);
```

除不尽时若不指定 scale 和 RoundingMode，可能抛 ArithmeticException。舍入方式必须与财务或业务规则一致，不能所有场景都默认四舍五入。

比较：

```java
new BigDecimal("1.0").equals(new BigDecimal("1.00"));      // false
new BigDecimal("1.0").compareTo(new BigDecimal("1.00"));   // 0
```

equals 同时考虑数值和 scale，compareTo 比较数值。业务上判断金额相同通常使用 compareTo，集合相等设计时要明确精度规则。

## 3. 日期、本地时间与 Instant

```java
LocalDate date = LocalDate.of(2026, 12, 3);
LocalDate parsed = LocalDate.parse("2026-12-03");

Instant now = Instant.now();
ZoneId shanghai = ZoneId.of("Asia/Shanghai");
ZonedDateTime local = now.atZone(shanghai);
```

- LocalDate：没有时间和时区的日期。
- LocalDateTime：本地日期时间，不代表全球唯一时刻。
- Instant：UTC 时间线上的一个时刻。
- ZonedDateTime/OffsetDateTime：带时区或偏移的时间。

跨服务保存事件时刻优先 Instant 或带偏移时间，展示给用户再转换时区。不要只存一个无时区字符串后假设所有服务器一致。

## 4. Duration、Period 与日期范围

```java
Duration elapsed = Duration.between(startInstant, endInstant);
Period age = Period.between(birthDate, LocalDate.now());
```

Duration 适合时间线上的小时分钟秒，Period 适合年月日。由于闰年和夏令时，二者不能随意互换。

日期范围常用“包含开始、不包含结束”：

```java
!timestamp.isBefore(start) && timestamp.isBefore(end)
```

这样相邻月份边界不会重复。

## 5. Optional 表达可能缺失

```java
Optional<User> findUser(String id) {
    User user = databaseFind(id);
    return Optional.ofNullable(user);
}
```

调用：

```java
User user = findUser("u1")
    .orElseThrow(() -> new NoSuchElementException("用户不存在"));
```

Optional 适合方法返回值，明确“可能没有”。不要返回 null Optional，也不要在方法里返回 `Optional.of(null)`。

通常不推荐把 Optional 用作实体字段、集合元素或所有方法参数；它会增加序列化和 API 复杂度。

## 6. orElse 与 orElseGet

```java
String defaultName = findName().orElse(createDefault());
```

`orElse` 的参数无论 Optional 是否有值都会先执行。如果创建默认值有昂贵或副作用操作，应使用：

```java
String defaultName = findName().orElseGet(() -> createDefault());
```

orElseGet 只在为空时调用 Supplier。默认对象不是昂贵操作时用 orElse 更直接。

避免 `optional.get()` 前不检查；这会失去 Optional 的意义。

## 7. 动手任务：订单时间与金额工具

1. 使用 BigDecimal 计算订单小计、折扣和两位小数舍入。
2. 用 compareTo 判断金额是否相等，并解释 equals 的 scale 差异。
3. 将订单时刻保存为 Instant，按 Asia/Shanghai 展示。
4. 使用“包含开始、不包含结束”查询当天订单。
5. 使用 Optional 表示查询不到用户，并用 orElseThrow 处理。
6. 演示 orElse 与 orElseGet 的执行差异。
7. 测试除不尽、零金额、跨时区、月末和 Optional 空值。

## 本章掌握检查

- 我从字符串创建 BigDecimal，并明确除法精度和舍入。
- 我知道 BigDecimal equals 与 compareTo 的差异。
- 我能区分 LocalDateTime、Instant 和 ZonedDateTime。
- 我使用 Duration/Period 及半开日期范围。
- 我正确使用 Optional，不滥用 get、字段或 orElse 副作用。

## 下一章预告

下一章学习文件 IO、NIO、JSON 和可恢复保存，完成一个能持久化的命令行项目。
