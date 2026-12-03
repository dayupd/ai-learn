# 异常体系、try-with-resources 与业务失败

异常用于报告无法正常完成的情况。可靠代码需要区分可恢复输入错误、外部系统故障和程序缺陷，同时保证文件、连接等资源在异常路径也能关闭。

## 本章目标

1. 区分 Checked 与 Unchecked 异常。
2. 使用 throw、throws、try/catch/finally。
3. 使用 try-with-resources 自动关闭 AutoCloseable。
4. 创建带上下文的业务异常并保留异常链。
5. 避免空 catch、过宽捕获和用异常控制普通循环。

## 1. 异常层次

```text
Throwable
├── Error：严重 JVM/系统问题，通常不由业务捕获恢复
└── Exception
    ├── RuntimeException：Unchecked
    └── 其他受检异常：Checked
```

Checked 异常要求调用者处理或继续声明，例如许多 IO 操作；Unchecked 包括 IllegalArgumentException、NullPointerException 等。

Unchecked 不等于“不严重”，Checked 也不等于“必须捕获后打印”。选择异常类型要表达调用者是否适合处理。

## 2. 抛出与声明

```java
static int divide(int dividend, int divisor) {
    if (divisor == 0) {
        throw new IllegalArgumentException("除数不能为零");
    }
    return dividend / divisor;
}
```

方法发现违反约定时主动抛出。对于受检异常：

```java
static String load(Path path) throws IOException {
    return Files.readString(path, StandardCharsets.UTF_8);
}
```

`throws IOException` 把处理责任交给调用者。不要为了不写 throws 把所有异常包装成无意义的 RuntimeException。

## 3. try/catch 与异常链

```java
try {
    int value = Integer.parseInt(text);
    System.out.println(value);
} catch (NumberFormatException error) {
    System.out.println("请输入合法整数");
}
```

catch 具体异常，try 中只放相关操作。不要把几十行业务全部包住后捕获 Exception，否则无法知道哪个操作失败。

需要补充上下文并继续抛出时：

```java
catch (IOException error) {
    throw new DataLoadException("无法加载用户文件：" + safeFileName, error);
}
```

第二个参数保留 cause，调用栈能追踪原始原因。文件名也要避免暴露敏感路径。

## 4. 自定义业务异常

```java
public class InsufficientStockException extends RuntimeException {
    private final String productId;

    public InsufficientStockException(String productId) {
        super("库存不足：" + productId);
        this.productId = productId;
    }

    public String getProductId() {
        return productId;
    }
}
```

业务异常用于可识别的业务失败，Web 层可映射为 409。不要每个字段错误都创建一个新类，可用稳定错误码和统一业务异常层次。

## 5. try-with-resources

```java
static String readFirstLine(Path path) throws IOException {
    try (BufferedReader reader = Files.newBufferedReader(
            path, StandardCharsets.UTF_8)) {
        return reader.readLine();
    }
}
```

BufferedReader 实现 AutoCloseable，离开代码块时自动 close，包括异常路径。多个资源可在一个 try 中声明，关闭顺序由语言规则处理。

优先于手写 finally close，避免关闭异常覆盖原始异常。 suppressed exceptions 等细节可在需要时阅读 API。

## 6. 不要吞异常

危险写法：

```java
try {
    save();
} catch (Exception ignored) {
    // 什么都没有：调用者以为保存成功
}
```

正确处理只有三种：

- 当前层能恢复：处理并验证结果。
- 当前层不适合处理：继续抛出。
- 当前层能补充上下文：记录安全日志或包装后抛出，避免重复打印同一异常。

finally 适合收尾，但资源已实现 AutoCloseable 时优先 try-with-resources。

## 7. 不要用异常代替正常业务

用户菜单输入错误可以提示重试；空查询结果可用 Optional 或明确结果。异常适合“不能正常完成当前操作”，不要为了每个可预期空值都制造昂贵堆栈。

同时不要因为性能恐惧拒绝所有异常。关键是语义和层次，不是异常一定慢或一定快。

## 8. 动手任务：健壮文件加载器

1. 使用 Files.newBufferedReader 和 try-with-resources 读取 UTF-8 文件。
2. 文件不存在时按业务返回空数据或明确错误，行为固定。
3. 非法数字输入提示重试，不使用空 catch。
4. 自定义 DataLoadException，保留原始 cause 和安全文件名。
5. 文件写入使用临时文件，失败时不覆盖正式文件。
6. 测试文件不存在、无权限、非法编码、非法数字和写入失败。
7. 检查正常和异常路径都关闭资源，最终错误能定位原因。

## 本章掌握检查

- 我能区分 Checked、Unchecked 和 Error。
- 我根据调用者能力选择捕获、声明或包装异常。
- 我使用 try-with-resources 自动关闭资源。
- 我的业务异常有稳定语义和安全上下文，保留 cause。
- 我不吞异常，也不用异常代替普通空结果和循环。

## 下一章预告

下一章学习 Lambda 和函数式接口，理解方法引用、内置函数接口、有效 final 和行为参数化。
