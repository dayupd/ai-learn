# 方法、参数、返回值与重载

方法把一个明确任务命名并隔离。好的方法让主流程像目录，让业务逻辑可以独立测试，也让修改不必影响整个类。

## 本章目标

1. 定义方法，理解方法签名和返回类型。
2. 区分位置参数、返回值和 `void`。
3. 理解 Java 的按值传递及对象引用值。
4. 正确使用方法重载，避免仅靠返回值区分。
5. 使用方法拆分业务、输入和输出，并理解递归终止。

## 1. 定义和调用

```java
public class Calculator {
    static int add(int first, int second) {
        return first + second;
    }

    public static void main(String[] args) {
        int result = add(2, 3);
        System.out.println(result);
    }
}
```

`int add` 表示返回 int；括号内是参数；`return` 返回结果并结束方法。

当前使用 `static` 是为了能在静态 main 中直接调用。面向对象章节会进一步区分类方法和实例方法。

## 2. 返回不等于打印

```java
static double calculateAverage(int[] values) {
    if (values == null || values.length == 0) {
        throw new IllegalArgumentException("values 不能为空");
    }

    long total = 0;
    for (int value : values) {
        total += value;
    }
    return (double) total / values.length;
}
```

方法返回计算结果，调用者决定打印、保存或继续计算。若方法只打印，测试和复用会更困难。

空数组在计算前处理；total 使用 long 减少大量 int 累加的溢出风险。

## 3. 按值传递

Java 始终按值传递。基本类型传的是数值副本：

```java
static void change(int value) {
    value = 100;
}

int original = 1;
change(original);
// original 仍为 1
```

引用类型传的是引用值副本，两个引用可指向同一对象：

```java
static void rename(StringBuilder builder) {
    builder.append("-updated");
}
```

方法内修改对象会影响调用者看到的同一对象；但若在方法内让参数引用指向新对象，不会改变调用者原引用。

Java 没有 C++ 那种 `T&` 引用参数语法，不要混用语言规则。

## 4. 方法重载

```java
static int add(int a, int b) {
    return a + b;
}

static long add(long a, long b) {
    return a + b;
}

static double add(double a, double b) {
    return a + b;
}
```

重载要求参数列表不同，不能只修改返回类型：

```java
// int calculate(int x) { ... }
// double calculate(int x) { ... } // 不能仅靠返回类型重载
```

重载过多、类型接近可能让调用难以阅读；业务含义不同就使用不同方法名，不为了少起名而滥用重载。

## 5. 作用域与可变参数

方法内局部变量只在对应代码块有效。循环变量 `i` 通常只在循环中有效。

可变参数：

```java
static int sum(int... values) {
    int total = 0;
    for (int value : values) {
        total += value;
    }
    return total;
}
```

调用 `sum(1, 2, 3)`。可变参数在方法内像数组，必须放在参数列表最后。空调用返回 0 是数学约定，但业务是否允许需要明确。

## 6. 递归与终止

```java
static long factorial(int n) {
    if (n < 0) {
        throw new IllegalArgumentException("n 不能为负");
    }
    if (n <= 1) {
        return 1;
    }
    return n * factorial(n - 1);
}
```

递归必须有基准情况和向基准靠近的参数变化。阶乘很快溢出 long，深度过大也可能栈溢出；实际任务能简单循环时不要为了技巧递归。

## 7. 动手任务：重构计算器

1. 定义 `add/subtract/multiply/divide` 方法，计算与打印分离。
2. divide 在除数为 0 时抛出 `IllegalArgumentException`。
3. 增加 `calculate(double a, String operator, double b)` 统一分派。
4. 未知运算符抛出异常，不返回伪造 0。
5. 编写 `readNumber` 和主菜单方法，拆分输入和业务。
6. 测试四则运算、负数、除零、未知运算符和连续调用。
7. 用一个基本类型和一个数组说明 Java 按值传递的差异表现。

## 本章掌握检查

- 我能定义带参数和返回值的方法，并区分返回与打印。
- 我知道 Java 始终按值传递，引用值可指向同一对象。
- 我重载时修改参数列表，不只修改返回类型。
- 我能使用可变参数并理解其数组形式。
- 我的递归有基准和溢出意识，业务方法可独立测试。

## 下一章预告

下一章学习数组和字符串：固定长度、索引、二维数组、String 不可变、equals、StringBuilder 和文本拆分。
