# Spring Boot：IoC、依赖注入与自动配置

Spring 的核心不是注解集合，而是容器管理对象及其依赖。IoC 把对象创建和装配交给容器，业务类通过构造器声明依赖，从而降低直接 new 全局对象的耦合。

## 本章目标

1. 理解 ApplicationContext、Bean 和控制反转。
2. 使用组件注解与构造器注入。
3. 使用 @Configuration、@Bean 和配置属性。
4. 理解 Bean 作用域、生命周期和循环依赖。
5. 理解 Starter 与自动配置，并保留显式业务边界。

## 1. 没有 IoC 的耦合

```java
class OrderController {
    private final OrderService service = new OrderService(
        new MySqlOrderRepository()
    );
}
```

Controller 自己创建服务与数据库实现，替换测试、配置和生命周期都困难。

IoC 后：

```java
@RestController
class OrderController {
    private final OrderService service;

    OrderController(OrderService service) {
        this.service = service;
    }
}
```

Controller 只声明“需要 OrderService”，容器负责提供实现。依赖通过构造器明确，测试可直接传入 Fake。

## 2. 组件与构造器注入

```java
@Service
class OrderService {
    private final OrderRepository repository;

    OrderService(OrderRepository repository) {
        this.repository = repository;
    }

    Order create(long amountCents) {
        if (amountCents <= 0) {
            throw new IllegalArgumentException("金额必须大于 0");
        }
        return repository.save(amountCents);
    }
}
```

只有一个构造器时通常不需要额外 `@Autowired`。字段注入会隐藏依赖、不利于 final 和独立测试，不推荐。

接口只在一个实现时可自动注入；多个实现时使用 @Qualifier、@Primary 或明确按业务选择，不要靠 bean 名字碰巧匹配。

## 3. @Configuration 与第三方 Bean

无法直接给第三方类加 @Component 时：

```java
@Configuration
class ClockConfig {
    @Bean
    Clock systemClock() {
        return Clock.systemUTC();
    }
}
```

Clock 是 JDK 的时间接口，注入后可固定时间测试。不要在每个服务里直接 `Instant.now()`，导致时间和时区测试困难。

@Bean 方法创建的对象由容器管理，配置类本身的代理行为按 Spring 当前实现工作，不要在同一方法中随意 new 出另一个不受控实例。

## 4. 配置绑定

```java
@ConfigurationProperties(prefix = "app.orders")
record OrderProperties(int maxPageSize, Duration requestTimeout) {}
```

启用配置属性扫描或注册后，在 `application.yml`：

```yaml
app:
  orders:
    max-page-size: 100
    request-timeout: 5s
```

配置对象在启动时校验范围，例如 maxPageSize 必须 1～500。数据库 URL 和密钥通过环境变量或安全配置提供，不写进公开 yml。

区分默认配置、环境配置和敏感配置，避免 application-prod.yml 提交真实密码。

## 5. Bean 作用域与生命周期

- singleton：默认，每个容器通常一个实例。
- prototype：每次获取新实例。
- request/session：Web 请求或会话范围。

singleton Bean 中不要保存当前用户的可变请求字段，否则多请求会串数据。状态应作为方法参数或请求作用域对象。

生命周期回调可用于初始化/清理，但不要把长时间网络请求放在容器启动的关键路径中，导致服务长期不就绪。

## 6. 循环依赖

A 依赖 B、B 又依赖 A 往往是职责边界问题。构造器循环依赖会尽早暴露。

解决：提取共享领域服务、引入事件或重新拆分，不通过字段注入和 @Lazy 长期掩盖设计问题。

容器管理生命周期不代表可以无限共享可变单例。

## 7. Starter 与自动配置

Spring Boot Starter 聚合一组常用依赖；自动配置根据 classpath、配置和已有 Bean 提供默认组件。

需要理解：

- 自动配置是条件性的，不是无条件覆盖你的 Bean。
- 使用 Actuator 的条件评估和 Bean 信息排查。
- 不要复制一堆注解而不读 starter 内容。
- 对外部数据库、消息和安全配置明确设置。
- 生产不依赖开发环境的自动建表或演示账号。

## 8. 动手任务：订单服务依赖注入

1. 定义 OrderRepository 接口和 OrderService 构造器注入。
2. 提供一个数据库实现与一个测试 Fake。
3. 使用 @Configuration 提供 Clock，所有时间通过它获取。
4. 使用 @ConfigurationProperties 绑定最大分页和超时，并校验。
5. 解决一个循环依赖，通过提取职责而不是 @Lazy。
6. 证明 singleton 中不保存请求用户状态。
7. 使用 Actuator 或启动日志解释一个自动配置为什么生效或未生效。

## 本章掌握检查

- 我通过构造器声明依赖，不在业务类中随意 new 基础设施。
- 我能用 @Bean 管理第三方对象，用配置属性绑定配置。
- 我理解 singleton 默认共享，不保存请求级可变状态。
- 我通过重新设计解决循环依赖。
- 我理解 Starter 与条件自动配置，不把 Spring 当注解魔法。

## 下一章预告

下一章实现 Spring MVC REST API：Controller、DTO、校验、状态码、统一错误、分页和幂等。
