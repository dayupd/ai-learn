# 变量、基本类型、类型转换与输入

Java 是静态类型语言：变量声明时就确定类型，编译器会在运行前发现许多类型错误。本章重点掌握基本类型、引用类型、转换、溢出和 Scanner 输入。

## 本章目标

1. 使用常见基本类型和引用类型保存数据。
2. 理解变量作用域、初始化和 `final` 常量。
3. 正确进行自动类型提升、强制转换和溢出检查。
4. 使用 Scanner 读取字符串和数字。
5. 区分浮点近似与精确金额，避免隐式类型错误。

## 1. 变量声明与初始化

```java
int age = 18;
long population = 1_000_000_000L;
double height = 1.75;
boolean isActive = true;
char grade = 'A';
String name = "小明";
```

变量先声明类型再使用。局部变量在使用前必须明确初始化：

```java
int count;
// System.out.println(count); // 编译错误：尚未初始化
count = 0;
```

`final` 表示变量不能重新赋值：

```java
final int DAYS_PER_WEEK = 7;
```

引用变量为 final 不代表引用对象内部不可变，例如 final 列表仍可能添加元素。

## 2. 常见基本类型

| 类型 | 用途 | 示例 |
|---|---|---|
| `int` | 常用整数 | `100` |
| `long` | 更大整数 | `100L` |
| `double` | 双精度浮点 | `3.14` |
| `float` | 单精度浮点 | `3.14f` |
| `boolean` | 真假 | `true` |
| `char` | 单个 UTF-16 代码单元 | `'A'` |
| `String` | 字符串引用类型 | `"Java"` |

整数除法会舍弃小数：

```java
System.out.println(5 / 2);       // 2
System.out.println(5 / 2.0);     // 2.5
```

需要小数结果时，至少一个操作数应是浮点类型。

## 3. 类型转换与溢出

```java
int small = 100;
long large = small;       // 自动拓宽
int restored = (int) large; // 显式缩窄
```

缩窄转换可能丢失信息，编译器要求你显式确认。不能把字符串直接用 `(int)` 转成整数，应使用 `Integer.parseInt`。

```java
int value = Integer.parseInt("123");
```

非法字符串会抛出 `NumberFormatException`，异常章节会学习恢复。

整数运算可能溢出且不自动抛异常：

```java
int max = Integer.MAX_VALUE;
int overflowed = max + 1;
```

金额、ID 和计数器需要选择足够类型，必要时使用 `Math.addExact` 等检查。

## 4. Scanner 输入

```java
import java.util.Scanner;

public class TemperatureInput {
    public static void main(String[] args) {
        Scanner scanner = new Scanner(System.in);

        System.out.print("名字：");
        String name = scanner.nextLine();

        System.out.print("年龄：");
        int age = Integer.parseInt(scanner.nextLine());

        System.out.println(name + "，明年 " + (age + 1) + " 岁");
    }
}
```

这里统一用 `nextLine()` 读取，再用 `parseInt`，减少 `nextInt()` 后遗留换行导致下一次 `nextLine()` 读空的问题。

不要关闭包裹 `System.in` 的 Scanner 后还继续使用系统输入；资源管理在异常章节进一步说明。

## 5. 浮点与精确金额

```java
System.out.println(0.1 + 0.2); // 可能显示 0.30000000000000004
```

二进制浮点不能精确表示所有十进制小数。温度、测量等可接受误差的场景可用 double；财务金额使用 `BigDecimal`，或在简单项目中用 long 保存“分”。

```java
long priceCents = 1250L;
System.out.printf("%.2f 元%n", priceCents / 100.0);
```

这里仅格式化展示，真正累计仍保持整数分。

## 6. 引用类型与 null

`String name = null;` 表示当前没有引用对象。调用 `name.length()` 会抛出 `NullPointerException`。

不要通过捕获 NPE 处理正常流程。对可能缺失的数据，在调用前明确检查，或使用合理默认值；Optional 的使用在第 13 章学习。

## 7. 动手任务：温度与金额转换器

1. 使用 Scanner 读取摄氏温度字符串，转换为 double。
2. 使用公式 `F = C × 9 / 5 + 32` 计算华氏度。
3. 使用 printf 保留两位小数。
4. 输入金额“元”字符串，入门版先转为 BigDecimal 并保存为分，或明确限制输入为整数分。
5. 测试 0、100、36.5、负温度和非法数字。
6. 演示整数除法、int 溢出和 0.1 + 0.2，并解释结果。
7. 使用 final 保存公式中不应改变的常量或业务上限。

## 本章掌握检查

- 我能选择 int、long、double、boolean、char 和 String。
- 我知道局部变量必须初始化，final 不等于对象不可变。
- 我能区分整数除法、自动拓宽和强制缩窄。
- 我统一用 nextLine 加显式解析处理数字输入。
- 我不会用 double 直接做精确财务累计，也不会忽略溢出与 null。

## 下一章预告

下一章学习条件、switch 和循环，让程序能够根据输入判断、重复处理，并正确控制边界与退出。
