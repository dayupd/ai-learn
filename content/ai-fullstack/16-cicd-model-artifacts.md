# CI/CD：代码、镜像与模型制品管理

AI 系统的发布对象不只是代码，还包括镜像、基座、adapter、量化版本、评估集和配置。专业流水线必须知道这次上线到底组合了哪些版本，并能重现和回滚。

## 本章目标

1. 建立代码检查、测试、镜像构建和部署流水线。
2. 区分代码、镜像、模型、数据和配置版本。
3. 使用 Registry 与 Release Manifest 管理制品。
4. 将质量、安全和性能门禁接入部署。
5. 保护 CI 密钥，防止不可信 PR 获取生产权限。

## 1. 一条最小流水线

```text
Pull Request
  → 代码检查与单元测试
  → 模型/RAG 评估
  → 构建并扫描镜像
  → 保存评估报告与候选版本
合并主分支
  → 推送不可变镜像
  → 部署到测试环境
  → 集成/性能/安全验收
  → 人工批准后灰度生产
```

模型训练通常不由每个前端 PR 自动触发，而是独立训练流水线产出候选模型，再通过评估进入发布。

## 2. GitHub Actions 骨架

```yaml
name: ai-service-ci

on:
  pull_request:
  push:
    branches: [main]

jobs:
  test:
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v4
      - uses: actions/setup-python@v5
        with:
          python-version: "3.11"
      - run: python -m pip install -e ".[dev]"
      - run: python -m pytest
      - run: python -m evals.run --config evals/ci.json

  build:
    if: github.event_name == 'push' && github.ref == 'refs/heads/main'
    needs: test
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v4
      - run: docker build -t registry.example.com/ai-gateway:${{ github.sha }} .
      - run: echo "通过受控登录后推送镜像并扫描"
```

实际部署需要使用受保护环境和 OIDC/最小权限凭据。不要把生产 Secret 暴露给不可信 fork PR，也不要在日志打印凭据。

## 3. Release Manifest

```json
{
  "code_commit": "git-sha",
  "gateway_image": "registry/...:sha256...",
  "web_image": "registry/...:sha256...",
  "base_model": "model-id@hash",
  "adapter": "lora-version@hash",
  "quantization": "recipe-version",
  "evaluation_dataset": "eval-v3@hash",
  "config_version": "config-v12",
  "evaluation_report": "report-id"
}
```

Manifest 是本次发布的完整身份。回滚时根据它恢复兼容组合，而不是只把代码回滚后继续使用不兼容的新模型。

制品使用不可变标签或 digest，禁止生产引用可被覆盖的 `latest`。

## 4. 模型训练与发布流水线

训练阶段保存：

- 数据与代码版本。
- 基座、tokenizer 和 chat template。
- SFT/LoRA/QLoRA/DPO 配置。
- checkpoint 和最终 adapter。
- 训练日志、验证指标和许可信息。

候选模型经过质量、安全和推理性能评估后才能进入 Registry。量化是从候选模型生成另一个独立 artifact，不覆盖原始模型。

## 5. CI 中的评估与性能

- 每个相关 PR：快速单元和关键评估。
- 合并或候选发布：完整质量、安全和兼容测试。
- 定时或模型更新：真实目标 GPU 性能基准。
- 发布前：迁移、备份、恢复和回滚检查。

性能测试需专用或受控 GPU 环境，不能用负载不稳定的共享机器直接比较微小变化。

## 6. 回滚与审计

保留每次部署的 Manifest、评估报告、审批人、时间和变更原因。出现质量或安全退化时：

- 停止继续灰度。
- 按版本路由回旧模型或镜像。
- 禁用异常工具或 Provider。
- 保留正在运行旧任务的兼容状态。
- 保存证据并创建回归测试。

回滚不是失败，而是正常生产能力。

## 7. 动手任务：建立可回滚发布流水线

1. 配置 PR 代码检查、单元测试和快速评估。
2. 主分支构建不可变镜像并扫描漏洞。
3. 建立独立模型训练与候选评估流水线。
4. 为每次发布生成 Release Manifest，包含代码、模型、数据和配置。
5. 在测试环境完成集成、性能、安全和恢复测试。
6. 使用受保护环境批准生产灰度，不给不可信 PR 生产密钥。
7. 执行一次回滚，验证代码、模型和旧任务状态仍兼容。

## 本章掌握检查

- 我的 CI 包含测试、评估、镜像扫描和受控部署。
- 我能通过 Manifest 说清一次发布的全部制品版本。
- 我区分训练、候选模型、量化和发布流水线。
- 我使用不可变镜像和模型哈希，不依赖 latest。
- 我能安全灰度、回滚并保留审计，不向不可信 PR 泄露密钥。

## 下一章预告

下一章完成 Tracing、成本治理和高可用：串联前端到推理，处理缓存、超时、fallback、取消和 Pod 故障。
