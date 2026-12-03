# JDK、JRE、JVM 与第一个 Java 程序

这一章建立 Java 的基本工作流：安装 JDK、编辑源代码、编译成字节码、由 JVM 运行、阅读编译错误。理解这条链路后，IDE 中的“运行按钮”就不再是黑盒。

## 本章目标

1. 区分 JDK、JRE、JVM 和 IDE。
2. 检查 Java 与编译器版本。
3. 编写、编译并运行第一个 Java 程序。
4. 理解类名、文件名和 `main` 方法入口。
5. 根据编译错误中的文件、行号和符号修复问题。

## 1. 四个工具的角色

- **JDK**：开发工具包，包含编译器 `javac` 和运行工具。
- **JRE**：运行 Java 程序所需环境；现代 JDK 已覆盖日常开发需要。
- **JVM**：执行字节码，提供内存管理、垃圾回收和跨平台运行环境。
- **IDE**：例如 IntelliJ IDEA，用于编辑、调试和项目管理，本身不是 Java 编译器。

源代码：

```text
HelloJava.java --javac--> HelloJava.class --java--> JVM 执行
```

`.class` 是字节码，不是某个操作系统直接执行的本地可执行文件。

## 2. 安装与检查

安装一个受支持的 Java LTS JDK，课程示例使用 Java 21 语法。安装后打开新的终端：

```bash
java -version
javac -version
```

两个命令都应可用且版本一致。若 `java` 可用而 `javac` 不可用，可能只安装了运行环境或 PATH 指向了错误位置。

IDE 使用的项目 SDK 也应检查，避免终端是 Java 21、IDE 却使用旧版本。

## 3. 第一个程序

创建 `HelloJava.java`：

```java
public class HelloJava {
    public static void main(String[] args) {
        System.out.println("Hello, Java!");
    }
}
```

- `public class HelloJava`：声明公开类，文件名必须是 `HelloJava.java`。
- `main`：Java 应用程序入口，方法签名先按固定形式掌握。
- `String[] args`：接收命令行参数。
- `System.out.println`：输出一行并换行。
- Java 语句以分号结束，大括号表示代码块。

编译并运行：

```bash
javac HelloJava.java
java HelloJava
```

运行时写类名 `HelloJava`，不要写 `java HelloJava.java`，也不要写 `.class`。

## 4. 读取命令行参数

```java
public class Greeting {
    public static void main(String[] args) {
        if (args.length == 0) {
            System.out.println("请提供一个名字");
            return;
        }
        System.out.println("你好，" + args[0]);
    }
}
```

编译运行：

```bash
javac Greeting.java
java Greeting 小明
```

`args[0]` 是第一个参数，数组从 0 开始。访问前先检查长度，避免 `ArrayIndexOutOfBoundsException`。

`return` 在 `main` 中用于提前结束方法，不是向终端打印返回值。

## 5. 注释与代码风格

```java
// 单行注释

/*
 * 多行注释
 */

/** 文档注释，用于说明类或公开方法的用途。 */
```

类名使用大驼峰，例如 `OrderService`；变量和方法使用小驼峰，例如 `orderCount`、`calculateTotal`。常量通常全大写加下划线。

缩进使用一致的 4 个空格或团队规范。格式化能提升可读性，但不会修复业务逻辑。

## 6. 读懂编译错误

例如缺少分号：

```java
System.out.println("Hello")
```

编译器会报告文件名、行号和错误原因。先修第一条错误，再重新编译。

常见问题：

- 文件名与 public 类名不一致。
- 使用中文引号或分号。
- 大括号、小括号不成对。
- 终端不在源文件目录。
- 把 `java` 和 `javac` 的用法混淆。
- 用旧 JDK 编译新语法。

## 7. 动手任务：个人信息程序

编写 `Profile.java`：

1. 接收两个命令行参数：名字和学习目标。
2. 参数不足时输出用法并正常结束。
3. 参数完整时输出两行信息。
4. 添加类和方法文档注释。
5. 在终端使用 `javac` 编译、`java` 运行。
6. 故意删除一个分号，记录第一条编译错误并修复。
7. 在 IDE 中运行同一程序，确认项目 SDK 与终端版本一致。

## 本章掌握检查

- 我能解释 JDK、JRE、JVM 和 IDE 的不同职责。
- 我能独立检查 Java 与 javac 版本。
- 我知道源文件、类名和 main 入口的要求。
- 我能从命令行读取参数并先检查长度。
- 我不会遇到错误就重装环境，而是先读第一条编译错误。

## 下一章预告

下一章学习变量、基本类型、引用类型、输入转换和溢出，让程序能够保存并计算真实数据。
