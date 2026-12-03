# 并发：锁、线程池、CompletableFuture 与虚拟线程

并发程序不仅要“同时执行”，还要保证共享数据一致、任务有界、异常可处理和线程能关闭。虚拟线程降低阻塞任务成本，但不会自动修复数据竞争。

## 本章目标

1. 理解线程生命周期、可见性和有序性。
2. 使用 synchronized、Lock、volatile 和并发容器。
3. 配置 ThreadPoolExecutor 的核心参数与拒绝策略。
4. 使用 CompletableFuture 编排异步任务。
5. 使用虚拟线程处理阻塞 IO，并避免死锁和无界任务。

## 1. 数据竞争

```java
int counter = 0;
```

多个线程同时执行 `counter++`，包含读取、修改和写回，结果可能少于预期。没有正确同步的共享可变状态会产生数据竞争。

简单计数可使用：

```java
AtomicInteger counter = new AtomicInteger();
counter.incrementAndGet();
```

AtomicInteger 适合单个原子状态；多个变量必须一起保持一致时，需要锁或更完整事务。

## 2. synchronized 与 Lock

```java
class Counter {
    private int value;

    synchronized void increment() {
        value++;
    }

    synchronized int getValue() {
        return value;
    }
}
```

同一对象锁保护 value，读写都遵守同一锁约定。只给写方法加锁、读取不加锁会破坏可见性与一致性。

ReentrantLock 提供 tryLock、可中断和多个 Condition 等能力，但必须在 finally 中 unlock。锁范围应尽量小，不要在锁内执行慢速外部网络请求。

多把锁使用一致顺序，避免死锁。

## 3. volatile 能做什么

volatile 保证可见性和一定有序性，适合状态标志：

```java
private volatile boolean running = true;
```

但 `volatile int count` 的 `count++` 仍不是原子复合操作。不能把 volatile 当锁或原子类替代。

不变对象、线程封闭和并发容器通常比共享可变字段更安全。

## 4. 线程池参数

```java
ThreadPoolExecutor executor = new ThreadPoolExecutor(
    4,
    8,
    60L,
    TimeUnit.SECONDS,
    new ArrayBlockingQueue<>(100),
    new ThreadPoolExecutor.CallerRunsPolicy()
);
```

核心参数：corePoolSize、maximumPoolSize、keepAliveTime、工作队列和拒绝策略。

任务先使用核心线程，随后按实现进入队列，达到条件再增加线程，最后触发拒绝。无界队列可能让 maximumPoolSize 永远用不上并造成内存积压。

CallerRunsPolicy 让提交线程执行，提供背压但会减慢提交者；AbortPolicy 直接拒绝。拒绝策略必须与业务容量匹配。

## 5. CompletableFuture

```java
CompletableFuture<String> userTask = CompletableFuture.supplyAsync(
    () -> loadUser(userId), executor);
CompletableFuture<String> ordersTask = CompletableFuture.supplyAsync(
    () -> loadOrders(userId), executor);

String result = userTask.thenCombine(
    ordersTask,
    (user, orders) -> user + " / " + orders
).join();
```

thenCombine 合并两个独立结果。异常通过 exceptionally/handle 处理，不要 join 后吞掉 CompletionException。

所有任务设置超时、取消和关闭 executor。异步不代表业务一定更快，独立 IO 并行才有意义。

## 6. ConcurrentHashMap 与并发容器

```java
ConcurrentHashMap<String, Long> counts = new ConcurrentHashMap<>();
counts.merge(key, 1L, Long::sum);
```

merge 是合适的原子更新能力之一。不要写成 `get → 判断 → put` 的非原子组合。

并发容器只保证其支持的操作语义，不会自动让包含多个容器和业务规则的整段逻辑原子。

## 7. 虚拟线程

```java
try (var executor = Executors.newVirtualThreadPerTaskExecutor()) {
    Future<String> result = executor.submit(() -> callBlockingApi());
    System.out.println(result.get());
}
```

虚拟线程适合大量阻塞 IO，每任务一个虚拟线程比固定平台线程池更自然。它不适合让 CPU 密集任务无限并发，也不会消除数据库连接池、外部限流和共享数据竞争。

避免在长时间 synchronized 或本地调用中阻塞导致载体线程 pinning 的影响，按 JDK 版本诊断。外部资源仍需有界并发。

## 8. 动手任务：并发订单统计器

1. 使用线程池处理订单文件，队列有界并设置拒绝策略。
2. 使用 ConcurrentHashMap.merge 统计分类金额。
3. 使用 CompletableFuture 并行读取两个独立数据源。
4. 为所有任务设置超时、异常处理和 executor 关闭。
5. 实现虚拟线程版本，比较阻塞 IO 场景的资源使用。
6. 故意制造共享 counter 数据竞争，再用 AtomicInteger 或锁修复。
7. 用两个锁演示死锁，通过统一顺序修复并用 jstack 验证。

## 本章掌握检查

- 我能识别复合操作的数据竞争，读写遵守同一同步策略。
- 我知道 volatile 不等于原子锁，锁范围避免慢 IO。
- 我能解释线程池核心、最大、队列和拒绝策略。
- 我使用 CompletableFuture 组合独立任务，并处理异常与关闭。
- 我理解虚拟线程适合阻塞 IO，但不会消除资源上限和数据竞争。

## 下一章预告

Java 工程基础完成后，下一章进入 Spring Boot：IoC、依赖注入、Bean 生命周期、配置和自动配置。
