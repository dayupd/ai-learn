# Docker、CI/CD 与可观测性

云原生交付要求应用可重复构建、自动测试、受控部署、可追踪和可回滚。微服务数量增加后，没有统一日志、指标和 Trace 就无法排查跨服务问题。

## 本章目标

1. 构建精简、非 root、可优雅停止的 Spring Boot 镜像。
2. 使用 CI/CD 执行测试、构建、扫描和受控部署。
3. 使用结构化日志、Prometheus 指标和 OpenTelemetry Trace。
4. 设计健康检查、配置、密钥和发布回滚。
5. 用故障与恢复验收，而不是只看 Pod Running。

## 1. Spring Boot Docker 镜像

```dockerfile
FROM eclipse-temurin:21-jdk AS builder
WORKDIR /app
COPY . .
RUN ./mvnw clean package -DskipTests

FROM eclipse-temurin:21-jre
WORKDIR /app
COPY --from=builder /app/target/order-service.jar app.jar
RUN useradd --system --uid 10001 appuser
USER 10001
ENTRYPOINT ["java", "-jar", "/app/app.jar"]
```

CI 中测试应独立执行，不用 `-DskipTests` 作为长期跳过测试理由；示例构建阶段只打包，测试必须在前置 job 通过。

生产固定基础镜像版本或 digest，镜像不包含 .env、数据库文件和生产密钥。JVM 内存与容器限制配合。

## 2. 优雅退出与健康

存活、就绪和启动探针分离。SIGTERM 到来时停止接新请求，等待或取消任务，关闭连接池和 MQ 消费者，保存长任务状态。

健康接口轻量，不执行完整订单创建。数据库或 MQ 短暂故障是否影响存活/就绪要按业务区分，避免全部实例同时重启。

日志输出标准输出/错误，平台采集。持久化数据写受控卷。

## 3. CI/CD 流水线

```text
PR → 编译、单元测试、安全检查
主分支 → 集成测试、镜像构建、扫描、推送不可变版本
测试环境 → 数据库迁移、集成与故障测试
生产 → 人工批准 → 灰度 → 指标观察 → 全量或回滚
```

每次发布记录代码 SHA、镜像 digest、数据库迁移、配置版本、依赖和评估报告。不可信 PR 不获取生产 Secret。

回滚按发布清单恢复兼容组合，数据库结构变更要支持旧版本短期共存。

## 4. 结构化日志与 Trace

日志包含 timestamp、level、service、instance、traceId、requestId、userId（必要时）、event 和 errorCode。敏感字段脱敏。

OpenTelemetry 在服务间传播 trace context：

```text
Gateway → Order Service → Inventory Service → MySQL/RabbitMQ
```

Trace 展示真实路径、耗时、错误和重试。采样策略要保留错误与高延迟，同时控制数据量。

不同服务时钟和实例信息影响分析，需统一时间与元数据。

## 5. Prometheus 指标

核心指标：

- HTTP 请求量、错误率、P50/P95/P99。
- 线程池、连接池和队列。
- JVM 堆、GC、线程和直接内存。
- 数据库慢查询与锁等待。
- RabbitMQ 积压、ACK、重试和死信。
- 业务订单成功率、库存冲突和人工接管。

指标标签不能放 userId/orderId 等无限高基数值，否则监控存储会膨胀；具体 ID 放 Trace/日志。

告警必须可行动，避免每次轻微波动都触发。

## 6. 配置、密钥与发布

配置中心管理非敏感配置和版本；Secret 管理使用最小权限和加密，日志不打印。生产启动验证必需配置。

灰度发布按固定用户/任务路由，避免一次会话频繁切换。迁移采用先扩展、兼容、回填、切换、清理，不直接删除旧字段。

备份定期恢复演练。回滚代码时同时检查数据库、消息契约和旧任务状态。

## 7. 上线验收

- CI 测试、扫描和不可变制品通过。
- 测试环境迁移、集成、故障和恢复通过。
- 生产配置和密钥无泄露。
- 探针、SIGTERM 和资源限制正确。
- 日志、指标和 Trace 能定位一次真实请求。
- 告警、备份恢复和故障禁用可用。
- 灰度、回滚和旧任务兼容经过演练。

## 8. 动手任务：完成订单系统生产交付

1. 编写多阶段 Dockerfile，使用 Java 21、非 root 和固定镜像。
2. 建立 PR、主分支、测试环境和生产灰度流水线。
3. 生成包含代码、镜像、迁移、配置和报告的发布清单。
4. 接入结构化日志、Prometheus 和 OpenTelemetry。
5. 配置探针、资源、优雅停止和队列背压。
6. 执行一次灰度、一次回滚、一次备份恢复和一次 Pod 故障。
7. 检查无高基数指标、无敏感日志，完成上线验收报告。

## 本章掌握检查

- 我的镜像可复现、非 root、无密钥并支持优雅停止。
- 我的 CI/CD 有测试、扫描、受控批准和不可变版本。
- 我能用日志、指标和 Trace 定位跨服务问题。
- 我理解高基数指标、状态兼容和备份恢复风险。
- 我通过灰度、回滚和真实故障验收，而非只看 Running。

## 下一章预告

最后一章整合全部能力，完成订单与库存后端系统，并进行并发、安全、恢复和结课答辩。
