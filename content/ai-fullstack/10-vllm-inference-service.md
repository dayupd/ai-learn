# vLLM 推理服务：KV Cache、批处理与流式输出

vLLM 负责高效执行模型推理并提供 OpenAI 兼容接口。部署服务不只是把端口启动，还要理解显存、上下文、并发和批处理如何共同影响吞吐与延迟。

## 本章目标

1. 启动并调用 vLLM 的 OpenAI 兼容服务。
2. 理解 KV Cache、PagedAttention 和 Continuous Batching。
3. 配置模型、上下文、显存和 adapter 加载。
4. 使用流式输出、Prefix Caching 和取消机制。
5. 识别显存不足、长上下文和并发导致的性能问题。

## 1. 启动服务

```bash
vllm serve /models/base-model \
  --served-model-name domain-assistant \
  --host 127.0.0.1 \
  --port 8000
```

模型路径可以是受控本地目录或你获授权的模型 ID。生产不要把推理端口无认证暴露到公网，而应通过 FastAPI 网关访问。

启动前检查模型许可、文件完整性、GPU/驱动/CUDA、vLLM 版本和模型架构支持。保存镜像、配置和模型哈希。

## 2. KV Cache 为什么重要

自回归生成时，注意力需要之前 Token 的 Key/Value 信息。KV Cache 避免重复计算，但会随序列长度、并发请求、层数和隐藏维度增长。

显存大致同时受：

- 模型权重。
- 每个活跃序列的 KV Cache。
- 批处理和临时计算。
- CUDA 与框架开销。

因此“模型能加载”不代表能支持长上下文或高并发。`max_model_len` 等设置必须结合真实业务长度和显存测试。

## 3. PagedAttention 与 Continuous Batching

PagedAttention 用分页方式管理 KV Cache，减少不连续分配造成的浪费；Continuous Batching 让新请求可在现有批次运行中按调度加入，提高 GPU 利用率。

它们改善资源使用，不代表延迟一定随并发线性改善。调度还受到显存、序列长度、输出长度和硬件带宽限制。

不要只看服务启动日志中的最大吞吐宣传，要用自己的模型和请求分布压测。

## 4. 调用流式接口

```python
from openai import OpenAI

client = OpenAI(
    base_url="http://127.0.0.1:8000/v1",
    api_key="local-development-only",
)

stream = client.chat.completions.create(
    model="domain-assistant",
    messages=[{"role": "user", "content": "解释 KV Cache"}],
    stream=True,
)

for chunk in stream:
    if chunk.choices and chunk.choices[0].delta.content:
        print(chunk.choices[0].delta.content, end="", flush=True)
```

生产 API Key 由认证体系提供，示例值只用于本地兼容接口。客户端需要超时、状态检查和异常处理。

## 5. Prefix Caching 的适用条件

多个请求共享完全相同的长前缀（例如固定系统提示和相同文档前缀）时，前缀缓存可能减少重复计算。

它要求前缀内容和相关配置确实匹配，不能随便把不同用户权限或不同文档版本混用。缓存有效性和隐私边界要随版本管理。

Prefix Caching 不是跨问题语义缓存，也不保证所有请求都加速，应比较命中率和 TTFT。

## 6. 加载 LoRA 与量化模型

vLLM 支持部分模型的 LoRA 和量化部署，具体参数与格式随版本和模型架构确认。需要保证：

- 基座、adapter、tokenizer 和 chat template 兼容。
- 量化格式与当前硬件/推理内核兼容。
- 模型名称与 adapter 路由明确。
- 不同用户只能访问获授权模型。
- 加载后先跑固定质量和性能评估。

不要因为能加载 adapter 就省略基座版本记录。

## 7. 服务参数与故障

重点关注最大模型长度、GPU 显存利用、并发、调度和日志。参数应按当前版本文档调整，不用网络教程中的固定值覆盖所有环境。

常见故障：

- OOM：权重、KV Cache 或激活超限。
- 首 Token 很慢：队列、预填充、模型加载或路由问题。
- 生成慢：解码带宽、批次和输出长度问题。
- 客户端断开仍生成：取消没有完整传播。
- 量化模型无法启动：格式或硬件内核不兼容。

## 8. 动手任务：部署 LoRA 模型推理服务

1. 启动基座或兼容 LoRA 的 vLLM 服务，固定版本和模型哈希。
2. 通过 OpenAI 兼容客户端完成流式问答。
3. 测试不同上下文长度和并发，观察显存与 TTFT。
4. 对共享固定前缀评估 Prefix Caching 的收益与缓存键边界。
5. 验证客户端断开后上游请求停止。
6. 检查模型端口不直接暴露公网，网关有认证。
7. 记录启动配置、模型/adapter 版本、故障和恢复步骤。

## 本章掌握检查

- 我能解释 KV Cache 随序列和并发增长的显存压力。
- 我理解 PagedAttention 与 Continuous Batching 的作用和限制。
- 我能启动并流式调用 vLLM，而不是只验证端口。
- 我谨慎使用 Prefix Caching，并保留版本和权限边界。
- 我能区分模型加载、长上下文、并发和取消问题。

## 下一章预告

下一章学习量化部署：权重与激活、校准、硬件内核、模型质量和速度权衡，避免只看文件体积。
