# Kubernetes：GPU 部署、探针与弹性伸缩

Kubernetes 提供服务编排、健康恢复和滚动发布，但不会自动理解模型加载、KV Cache 和 GPU 成本。部署时必须把推理服务的资源与生命周期表达清楚。

## 本章目标

1. 使用 Deployment、Service、ConfigMap 和 Secret 管理服务。
2. 配置 GPU requests/limits、模型卷和节点调度。
3. 设置存活、就绪、滚动更新和优雅终止。
4. 使用 HPA 与队列/延迟等指标做谨慎伸缩。
5. 处理节点故障、模型加载和 GPU 资源不足。

## 1. 核心对象

- Deployment：管理无状态或可控副本与发布。
- Service：提供稳定内部访问地址。
- Ingress/云 LB：将外部流量引入，通常先进入网关。
- ConfigMap：非敏感配置。
- Secret：敏感配置引用，仍需加密和访问控制。
- PVC：持久模型或任务数据，是否只读按用途配置。

网关和 vLLM 可拆成不同 Deployment，分别扩缩容。 vLLM 副本需要模型和 GPU，成本与启动时间远高于普通 Web 副本。

## 2. GPU 资源配置

```yaml
resources:
  requests:
    cpu: "4"
    memory: 16Gi
    nvidia.com/gpu: "1"
  limits:
    cpu: "8"
    memory: 32Gi
    nvidia.com/gpu: "1"
```

资源名称和驱动由 GPU 插件与平台决定。requests 影响调度，limits 限制使用；GPU 通常需要请求和限制一致。

节点标签、亲和性和 taints 可用于把模型调度到兼容 GPU。不要假设所有节点都能加载同一量化格式。

## 3. 探针与模型启动

```yaml
readinessProbe:
  httpGet:
    path: /ready
    port: 8000
  periodSeconds: 10
  failureThreshold: 30
livenessProbe:
  httpGet:
    path: /health
    port: 8000
  periodSeconds: 20
```

就绪探针检查模型是否加载且能否服务；存活探针检查进程是否失去工作能力。外部模型服务短暂超时不能轻易导致存活失败重启。

启动探针或合理的 initialDelay/failureThreshold 可适配大模型加载。探针要轻量，不能每次触发完整长文本生成。

## 4. 滚动更新与优雅停止

配置 `terminationGracePeriodSeconds` 和 preStop/应用 SIGTERM 逻辑：

- 从 Service 摘除并不再接新请求。
- 等待短请求完成或按策略取消。
- 长任务保存检查点。
- 关闭上游和模型资源。
- 超过宽限期由平台终止，恢复机制接管。

新旧模型版本滚动共存时，API、状态和数据格式必须兼容。模型体积大、节点多时，发布速度和镜像/权重预热需要计划。

## 5. HPA 与伸缩指标

CPU 利用率不一定代表 GPU 推理瓶颈。更有意义指标：

- 等待队列长度。
- 活跃序列与 KV Cache 使用。
- TTFT、P95 延迟。
- 每 Pod 并发和吞吐。
- GPU 利用与显存压力。

HPA 使用自定义指标需相应监控与适配器。扩容冷启动可能数分钟，不能当作瞬时流量解决方案；需要容量预留、限流和队列背压。

缩容也要避免频繁抖动和强制中断长请求。

## 6. 故障与高可用

- 节点故障：Pod 重建，但 GPU 资源和模型加载可能延迟。
- 模型加载失败：不就绪，保留事件和日志。
- 网关故障：快速重启或切换，不直接影响推理状态。
- 单个副本慢：通过就绪和流量策略隔离。
- 配额用尽：主动拒绝或排队，不无限堆积。

重要服务可配 PodDisruptionBudget、反亲和和跨可用区部署，但 GPU 库存和数据传输成本需要权衡。

## 7. 动手任务：部署推理服务到 Kubernetes

1. 为网关和 vLLM 分别编写 Deployment 与 Service。
2. 配置 GPU、CPU、内存、模型只读卷和节点调度。
3. 添加存活、就绪、启动和优雅停止配置。
4. 使用队列长度或 P95 延迟设计 HPA，并限制并发和最大副本。
5. 执行一次滚动更新，观察新旧模型兼容与任务恢复。
6. 模拟节点不可用、模型挂载失败、GPU 不足和流量突增。
7. 保存资源清单、监控截图、故障记录和恢复步骤。

## 本章掌握检查

- 我能区分网关与推理服务的资源和扩缩容策略。
- 我正确配置 GPU requests/limits 和兼容节点。
- 我不会让存活性探针因正常模型加载反复重启。
- 我理解 HPA 冷启动和自定义指标，不把 CPU 当唯一瓶颈。
- 我能处理滚动更新、节点故障和长任务恢复。

## 下一章预告

下一章建立 CI/CD：代码检查、测试、镜像构建、模型制品管理、自动部署和可回滚版本清单。
