# QLoRA：4-bit 基座与显存优化

QLoRA 将冻结基座量化到 4-bit，再用较高精度的 LoRA 参数进行训练，从而降低显存需求。它不是“任何模型都能塞进消费级显卡”的保证，仍需考虑序列长度、激活、优化器和 batch。

## 本章目标

1. 理解 4-bit 冻结基座与 LoRA 训练参数的分工。
2. 理解 NF4、计算精度和量化对质量的影响。
3. 估算权重、梯度、优化器、激活和临时缓冲的显存。
4. 使用 BitsAndBytesConfig 与 PEFT 建立 QLoRA。
5. 通过基准和评估比较 QLoRA 与 LoRA，而不只看能否启动。

## 1. QLoRA 的结构

```text
基座权重：4-bit 量化、冻结
计算过程：按配置使用 BF16/FP16 等计算精度
LoRA 参数：使用适合训练的精度，反向更新
输出：LoRA adapter，而非直接得到 4-bit 全量训练权重
```

量化降低基座权重存储和加载成本，低秩适配避免全参数优化器状态。激活和注意力仍需显存，长上下文可能迅速成为瓶颈。

## 2. NF4 与计算精度

NF4 是面向近似正态分布权重设计的 4-bit 量化类型。量化类型和 double quantization 等选项影响存储与计算，但收益与硬件、实现有关。

`bnb_4bit_compute_dtype` 控制部分计算精度，不等于把全部权重恢复成 BF16。需要 GPU 支持；不支持 BF16 时按环境选择 FP16。

## 3. BitsAndBytes 配置

```python
import torch
from transformers import AutoModelForCausalLM, AutoTokenizer, BitsAndBytesConfig

quantization = BitsAndBytesConfig(
    load_in_4bit=True,
    bnb_4bit_quant_type="nf4",
    bnb_4bit_use_double_quant=True,
    bnb_4bit_compute_dtype=torch.bfloat16,
)

base_model_id = "your/base-model"
tokenizer = AutoTokenizer.from_pretrained(base_model_id)
model = AutoModelForCausalLM.from_pretrained(
    base_model_id,
    quantization_config=quantization,
    device_map="auto",
)
```

之后按目标模块添加 LoRA，并使用与量化训练兼容的训练器和预处理。`device_map="auto"` 是加载便利，不代表多卡训练或性能自动最优。

不要在未读支持说明时把任意量化配置、PEFT 版本和 trainer 混用。

## 4. 显存不只有模型权重

显存大致来自：

- 量化基座权重。
- LoRA 权重、梯度和优化器状态。
- 激活、注意力和中间结果。
- 数据与临时缓冲。
- CUDA 上下文和框架开销。

长序列、大 batch 和大词表 logits 都可能占用大量显存。训练与推理的显存构成不同，不能用“推理能加载”推断“训练一定可行”。

## 5. 降低显存的手段

- 减小 micro batch，使用梯度累积保持有效 batch。
- 缩短最大序列，先检查回答是否被截断。
- 开启适当的 gradient checkpointing，以计算换显存。
- 减少 target modules 或 rank。
- 选择更小基座模型。
- 使用支持的 paged optimizer 或分布式训练。

梯度 checkpointing 会增加计算时间；缩短上下文可能伤害任务质量，不能用 OOM 消失作为唯一成功标准。

## 6. QLoRA 与 LoRA 怎样比较

固定基座、数据、rank、训练步数和评估集，比较：

- 峰值显存与训练吞吐。
- 训练时间和能耗/成本。
- 验证任务指标与通用能力。
- 模型输出长度、引用和拒答。
- 导出 adapter 与部署兼容性。

QLoRA 的质量可能接近 LoRA，但具体差距依模型、数据和配置而定，必须实测。

## 7. Checkpoint 与恢复

保存 adapter、优化器状态（若需续训）、训练步数、数据版本、随机数状态和硬件配置。只保存最终 adapter 可部署，但不一定能无缝恢复训练。

定期验证 checkpoint 能加载，并保留最佳验证版本。磁盘空间和对象存储成本也要纳入训练计划。

## 8. 动手任务：完成 QLoRA 显存与质量实验

1. 用目标模型建立 4-bit NF4 加载和 LoRA 配置。
2. 记录模型加载、单步和峰值显存，而不只记录启动成功。
3. 从较小序列和 micro batch 开始，使用梯度累积。
4. 测试 gradient checkpointing 前后的显存和训练时间。
5. 固定评估集比较 QLoRA 与 LoRA/基线。
6. 检查长回答截断、EOS 和质量退化。
7. 保存最佳 adapter、训练配置、恢复信息和完整实验报告。

## 本章掌握检查

- 我理解 QLoRA 是冻结量化基座加可训练 LoRA，不是全参数 4-bit 训练。
- 我区分量化存储精度与计算精度。
- 我估算显存时包含激活、梯度和优化器，而非只看权重。
- 我会权衡序列、batch、checkpointing、质量和速度。
- 我通过同一评估集比较 QLoRA，不承诺某张显卡适配任意模型。

## 下一章预告

下一章学习 DPO：chosen/rejected、reference model、偏好偏差、长度偏差和训练后质量/安全回归。
