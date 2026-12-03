# JUnit 5、调试、日志与测试边界

可靠项目不仅要写测试，还要让测试能定位行为、隔离依赖并持续执行。调试器用于观察真实状态，日志用于生产追踪，单元测试用于固定规则，三者不能互相替代。

## 本章目标

1. 使用 JUnit 5 编写正常、边界和异常测试。
2. 使用参数化测试与 assertThrows。
3. 使用 Mock 隔离外部依赖，但不过度 mock。
4. 使用断点、调用栈和结构化日志定位问题。
5. 区分单元、集成和端到端测试，避免只追求覆盖率。

## 1. 第一个测试

```java
import static org.junit.jupiter.api.Assertions.assertEquals;
import org.junit.jupiter.api.Test;

class CalculatorTest {
    @Test
    void addsTwoNumbers() {
        Calculator calculator = new Calculator();
        assertEquals(5, calculator.add(2, 3));
    }
}
```

测试名描述行为，不只写 `test1`。每个测试独立创建状态，不依赖执行顺序。

断言使用明确期望值，浮点使用容差：

```java
assertEquals(0.3, calculator.divide(0.6, 2), 0.000001);
```

BigDecimal 金额可用 compareTo 或明确 scale/equals 规则。

## 2. 参数化与边界

```java
@ParameterizedTest
@CsvSource({
    "6, 3, 2",
    "0, 5, 0",
    "-6, 3, -2"
})
void dividesValues(int a, int b, int expected) {
    assertEquals(expected, Calculator.divide(a, b));
}
```

边界包括空容器、单元素、零、负数、最大最小值、重复值和非法输入。不要用大量重复测试方法复制同一规则。

## 3. 异常测试

```java
@Test
void rejectsDivisionByZero() {
    IllegalArgumentException error = assertThrows(
        IllegalArgumentException.class,
        () -> Calculator.divide(1, 0)
    );
    assertEquals("除数不能为零", error.getMessage());
}
```

异常测试不仅检查类型，也可检查安全、稳定的错误信息。不要写“只要没异常就打印成功”而不使用 assertThrows。

## 4. Mock 与依赖注入

若 OrderService 依赖 PaymentGateway：

```java
interface PaymentGateway {
    PaymentResult pay(long amountCents);
}
```

通过构造器注入，测试可以使用 Fake 或 Mockito 模拟超时和失败。重点验证：

- 服务调用参数。
- 业务状态转换。
- 失败时是否回滚或保持状态。
- 重试次数和幂等键。
- 不调用禁止动作。

不要把被测业务逻辑本身也 mock 掉。数据库事务和真实约束需要集成测试，而不是全部内存 fake。

## 5. 调试方法

1. 稳定复现输入、操作和期望结果。
2. 在可疑分支设置断点。
3. 观察真实参数、对象状态和返回值。
4. 使用 step over/into 和调用栈定位路径。
5. 修改一个假设并重新验证。
6. 修复后添加能复现 bug 的测试。

条件断点和异常断点适合大型项目。不要把所有日志都打开后只看输出海。

## 6. SLF4J 与结构化日志

```java
private static final Logger log = LoggerFactory.getLogger(OrderService.class);

public void createOrder(String orderId) {
    log.info("创建订单，orderId={}", orderId);
}
```

使用参数占位，避免不必要字符串拼接。日志包含 requestId/orderId 等关联信息，但不记录密码、完整 Token 和敏感个人信息。

级别：DEBUG 调试、INFO 关键业务事件、WARN 可恢复异常、ERROR 需要关注的失败。不要所有事件都 ERROR，也不要 INFO 记录每个循环元素。

## 7. 测试层次与质量

- 单元测试：纯业务规则，快速稳定。
- 集成测试：数据库、HTTP、事务、序列化。
- 端到端测试：真实用户主流程。
- 恢复测试：超时、重启、重复执行和回滚。

覆盖率帮助发现未测代码，但 100% 覆盖不代表业务正确。测试的断言和场景质量比覆盖率数字更重要。

## 8. 动手任务：为订单服务建立测试集

1. 为金额计算和库存判断写正常、边界、参数化测试。
2. 为除零、负金额和库存不足写异常测试。
3. 使用 Fake PaymentGateway 测试超时、重复响应和幂等键。
4. 使用真实测试数据库验证事务和唯一约束。
5. 使用 SLF4J 记录 orderId/requestId，检查无敏感字段。
6. 人为制造一个计算错误，先用失败测试复现再修复。
7. 在 IDE 中使用断点和调用栈定位一次失败，并记录证据。

## 本章掌握检查

- 我的测试独立、有明确断言，并覆盖边界和异常。
- 我使用参数化减少重复，不用无意义覆盖率替代质量。
- 我通过依赖注入隔离外部服务，但不会 mock 掉被测逻辑。
- 我能使用断点、调用栈和结构化日志定位问题。
- 我知道数据库约束、事务和恢复需要集成测试。

## 下一章预告

下一章进入 JVM：内存结构、对象生命周期、类加载、GC、JIT 参数和 OOM 排查。
