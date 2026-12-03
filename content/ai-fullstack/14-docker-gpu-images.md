# Docker：多阶段构建、GPU 与模型权重

容器化让运行环境可重复，但 AI 服务还涉及大模型权重、GPU 驱动、显存和优雅停止。把 Dockerfile 写小只是基础，更重要的是模型、密钥和运行资源不混进镜像。

## 本章目标

1. 使用多阶段构建生成精简、可复现服务镜像。
2. 固定基础镜像与依赖，使用非 root 用户运行。
3. 区分镜像中的代码与外部模型权重。
4. 配置 GPU、健康检查、日志和 SIGTERM 优雅退出。
5. 处理镜像安全、构建缓存和模型加载失败。

## 1. 镜像里应该放什么

镜像适合包含：应用代码、锁定 Python/Node 依赖、推理运行库和必要系统包。

不应包含：真实 API Key、生产数据库、个人数据、测试集答案和重复的大模型权重副本。

模型权重通常通过持久卷、对象存储或受控模型仓库挂载，并保存版本和哈希。这样更新代码不必复制几十 GB 权重，也能独立回滚。

## 2. 多阶段构建示例

```dockerfile
FROM python:3.11-slim AS builder
WORKDIR /app
COPY pyproject.toml ./
COPY src ./src
RUN python -m pip install --upgrade pip && pip wheel --wheel-dir=/wheels .

FROM python:3.11-slim
ENV PYTHONDONTWRITEBYTECODE=1 PYTHONUNBUFFERED=1
WORKDIR /app
COPY --from=builder /wheels /wheels
RUN pip install --no-cache-dir /wheels/* && useradd --create-home appuser
COPY src ./src
USER appuser
CMD ["python", "-m", "agent_service"]
```

真实项目按 src/pyproject 配置调整构建。基础镜像应固定明确版本或 digest，而不是生产长期使用 `latest`。

多阶段构建把编译工具和最终运行环境分离，减少体积与攻击面。

## 3. GPU 与 vLLM 镜像

GPU 推理需要容器内 CUDA/用户态库与宿主机驱动兼容，并使用容器运行时正确暴露 GPU。优先使用推理框架官方或组织审核的基础镜像，固定版本并验证模型格式。

启动后检查：

- 容器能看到预期 GPU。
- 模型和量化内核可运行。
- 显存、共享内存和临时目录足够。
- 模型权重路径只读且版本正确。
- 不依赖宿主机个人目录。

本地 Docker Desktop、Linux GPU 节点和云 GPU 的配置不同，应按实际平台文档验证。

## 4. 健康检查与优雅退出

存活检查表示进程是否可运行，就绪检查表示是否可接收流量。模型仍在加载时通常不就绪，但不应仅因加载慢就反复被重启。

SIGTERM 到来时：

1. 停止接收新请求。
2. 通知正在运行的生成任务和 worker。
3. 按宽限期等待或取消。
4. 关闭 HTTP 客户端、数据库和模型资源。
5. 记录退出原因并释放 GPU。

超过宽限期强制终止时，持久任务应能从检查点恢复，不产生重复副作用。

## 5. 日志、文件与非 root

日志写标准输出/错误，由平台收集，不依赖容器内随时丢失的文件。必须持久化的数据写挂载卷。

使用非 root 用户，限制文件系统和 capabilities。模型下载工具不应在每次容器重启都自动从不可信地址拉取最新版本。

健康接口不泄露模型路径、密钥和内部依赖细节。

## 6. 构建与运行验证

```bash
docker build -t registry.example.com/ai-gateway:1.0.0 .
docker run --rm -p 8080:8080 registry.example.com/ai-gateway:1.0.0
```

验证：

- 干净环境能构建。
- 配置缺失时明确失败。
- 运行用户和文件权限正确。
- 镜像扫描无未接受的高危漏洞。
- 健康、就绪和优雅退出符合预期。
- 模型挂载失败不会误加载另一版本。

## 7. 动手任务：容器化网关与推理服务

1. 为 FastAPI 网关编写多阶段 Dockerfile，固定依赖和基础镜像。
2. 使用非 root 用户、标准输出日志和明确启动命令。
3. 为 vLLM 选择受支持 GPU 基础镜像，权重通过只读挂载提供。
4. 配置存活、就绪和 SIGTERM 优雅退出。
5. 测试模型不存在、GPU 不可用、配置缺失和权限不足。
6. 模拟运行中停止容器，验证任务状态和资源释放。
7. 保存镜像版本、依赖锁、模型哈希和运行说明。

## 本章掌握检查

- 我的镜像包含代码与运行依赖，不包含真实密钥和重复权重。
- 我固定基础镜像与依赖，并使用非 root 运行。
- 我验证 GPU、模型格式和权重版本兼容。
- 我区分存活与就绪，并处理 SIGTERM 和任务恢复。
- 我的容器在干净环境可构建，故障时有明确日志和退出行为。

## 下一章预告

下一章将服务部署到 Kubernetes：Pod、Deployment、Service、GPU 资源、探针、HPA 和滚动发布。
