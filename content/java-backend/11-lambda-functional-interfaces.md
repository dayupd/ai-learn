# Lambda、函数式接口与方法引用

Lambda 把一段行为作为参数传递，让排序、筛选、事件处理和异步任务更简洁。它不是匿名类语法糖的简单替代，而是与函数式接口和目标类型共同工作。

## 本章目标

1. 理解函数式接口和 Lambda 目标类型。
2. 使用 Predicate、Function、Consumer、Supplier。
3. 使用方法引用简化已有行为。
4. 理解 effectively final 和变量捕获。
5. 避免过度嵌套 Lambda、隐藏副作用和异常处理混乱。

## 1. 函数式接口

函数式接口只有一个抽象方法：

```java
@FunctionalInterface
interface TextRule {
    boolean test(String text);
}
```

使用：

```java
TextRule notBlank = text -> text != null && !text.isBlank();
System.out.println(notBlank.test("Java"));
```

`@FunctionalInterface` 让编译器检查接口是否仍只有一个抽象方法。default/static 方法不影响这个抽象方法数量规则。

Lambda 的类型由赋值、参数或返回值位置决定，不是完全没有类型。

## 2. Lambda 语法

```java
(String text) -> text.length()
(String text) -> {
    String cleaned = text.trim();
    return cleaned.length();
}
text -> text.toUpperCase()
() -> "默认内容"
```

表达式体自动返回结果；代码块体需要 return。简单行为用表达式，多步行为提取为有意义方法，不要在 Lambda 中塞几十行业务。

## 3. 内置函数式接口

```java
Predicate<String> isLong = text -> text.length() > 10;
Function<String, Integer> length = String::length;
Consumer<String> printer = System.out::println;
Supplier<List<String>> listFactory = ArrayList::new;
```

- Predicate：输入一个值，返回 boolean。
- Function：输入 T，返回 R。
- Consumer：消费输入，不返回结果。
- Supplier：不提供输入，提供结果。

排序：

```java
List<String> names = new ArrayList<>(List.of("Bob", "Ann"));
names.sort(String::compareTo);
```

## 4. 方法引用

```java
Function<String, String> normalize = String::trim;
Function<String, Integer> parser = Integer::parseInt;
Supplier<ArrayList<String>> factory = ArrayList::new;
```

方法引用不是调用方法，而是引用符合函数式接口签名的方法。

`String::trim` 可理解为对输入字符串调用 trim；`Integer::parseInt` 把字符串解析成 int。无法匹配目标参数或返回类型时，编译器会报错。

如果 Lambda 内有额外逻辑，不必强行转成方法引用，可读性优先。

## 5. 自定义行为参数化

```java
static List<String> filterTexts(List<String> input, Predicate<String> rule) {
    List<String> result = new ArrayList<>();
    for (String text : input) {
        if (rule.test(text)) {
            result.add(text);
        }
    }
    return result;
}
```

调用：

```java
List<String> longTexts = filterTexts(texts, text -> text.length() > 5);
```

这样数据遍历和行为规则分离。对于通用场景优先使用内置接口，只有名称能表达领域含义时才创建自定义函数式接口。

## 6. 变量捕获与 effectively final

```java
int threshold = 5;
Predicate<Integer> rule = value -> value > threshold;
```

捕获的局部变量必须 final 或 effectively final：初始化后不再重新赋值。

错误：

```java
int threshold = 5;
// threshold = 10;
// Predicate<Integer> rule = value -> value > threshold;
```

原因是 Lambda 可能在当前方法结束后仍被执行，需要捕获稳定值。不要为了绕过限制使用单元素数组或 AtomicInteger 隐藏可变共享状态。

## 7. 异常与副作用

Lambda 中使用受检异常时，函数式接口的抽象方法必须声明，或在 Lambda 内处理。不能只是“框架不支持 checked”就全部吞掉。

Consumer 常用于副作用，但要让调用明显：

```java
names.forEach(name -> auditLog(name));
```

不要在看起来纯转换的 Function 中偷偷写数据库或发请求，否则复用、并行和测试都会出现意外。

## 8. 动手任务：可配置文本处理器

1. 定义函数式接口 TextRule，并用 @FunctionalInterface 检查。
2. 使用 Predicate/Function/Consumer/Supplier 各完成一个功能。
3. 实现 `filterTexts` 和 `mapTexts`，通过 Lambda 传入规则。
4. 使用 String::trim、Integer::parseInt 等方法引用。
5. 编写变量捕获示例，并解释 effectively final。
6. 处理解析失败的异常，不使用空 catch。
7. 测试空列表、null 规则、非法数字和不必要的副作用。

## 本章掌握检查

- 我能解释函数式接口只有一个抽象方法和目标类型。
- 我能选择 Predicate、Function、Consumer 和 Supplier。
- 我能用方法引用简化已有行为，不强求所有 Lambda 转换。
- 我理解局部变量捕获必须 final 或 effectively final。
- 我不会把隐藏副作用和未处理异常塞进看似纯函数的 Lambda。

## 下一章预告

下一章学习 Stream API：惰性中间操作、终止操作、map/filter/reduce、Collectors、副作用和并行流风险。
