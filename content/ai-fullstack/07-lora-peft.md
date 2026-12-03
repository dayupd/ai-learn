# LoRA 原理与 PEFT 实战

LoRA 不直接更新全部基座参数，而是在合适的线性层旁学习低秩增量。它能显著减少训练参数和适配器存储，但不会自动解决数据质量、评估或推理服务问题。

## 本章目标

1. 理解冻结基座与低秩增量 `BA` 的计算方式。
2. 理解 rank、alpha、dropout 和 target modules 的作用。
3. 使用 PEFT 创建 LoRA 模型并检查可训练参数。
4. 正确保存、加载和合并 adapter，保持基座兼容。
5. 用同一评估集比较基座、LoRA 和 RAG 基线，识别退化。

## 1. LoRA 核心机制

冻结原权重 `W`，增加低秩更新：

```text
W' = W + ΔW
ΔW = (α / r) × B × A
```

`A` 和 `B` 的维度由秩 `r` 限制。相比完整矩阵，低秩参数更少，因此训练与存储成本降低。

`r` 控制增量的表达容量，不是越大越好。更大 rank 增加参数、显存和过拟合风险，应通过验证集选择。

## 2. rank、alpha 与 dropout

- `rank`：低秩容量。
- `alpha`：与 rank 共同决定增量的缩放，不能单独看数值大小。
- `dropout`：降低过拟合，但过大可能欠拟合。
- `target_modules`：决定哪些线性层添加 LoRA，影响能力和参数成本。

target modules 名称随模型架构变化。应根据实际模型模块和官方支持列表选择，不要盲目复制其他模型的 `q_proj` 等配置。

## 3. PEFT 配置

```python
import torch
from peft import LoraConfig, get_peft_model
from transformers import AutoModelForCausalLM, AutoTokenizer

base_model_id = "your/base-model"
tokenizer = AutoTokenizer.from_pretrained(base_model_id)
model = AutoModelForCausalLM.from_pretrained(
    base_model_id,
    dtype=torch.bfloat16,
)

config = LoraConfig(
    r=16,
    lora_alpha=32,
    lora_dropout=0.05,
    target_modules=["q_proj", "v_proj"],
    task_type="CAUSAL_LM",
)
model = get_peft_model(model, config)
model.print_trainable_parameters()
```

`bfloat16` 需要硬件和模型支持，不支持时选择合适 `float16`。真实训练还要设置设备、数据 collator、训练参数和梯度配置。

`print_trainable_parameters` 用于检查是否只训练预期部分。若可训练参数为 0 或异常大，先检查模块名和模型加载。

## 4. 训练与验证

训练时固定：

- 基座模型和 tokenizer。
- 数据版本与 chat template。
- 最大长度、batch、梯度累积和学习率。
- 随机种子和硬件配置。

同时记录训练/验证 loss、任务指标和输出行为。LoRA 训练 loss 更低不代表引用、拒答和通用能力更好。

学习率过大可能导致行为剧烈变化，过小可能几乎没有适配；学习率和训练步数应通过小实验验证。

## 5. Adapter 保存与基座兼容

```python
model.save_pretrained("artifacts/lora-adapter")
tokenizer.save_pretrained("artifacts/lora-adapter")
```

保存内容还应包括基座模型 ID/版本、PEFT 配置、数据版本、训练配置和评估结果。

加载 adapter 时必须使用兼容基座和 tokenizer。不同基座或模板混用可能报错，也可能悄悄产生异常输出。

## 6. 合并与部署

合并把 LoRA 增量合入基座权重，推理时不再单独维护 adapter 分支，但会生成一套完整模型权重，增加存储。

保留 adapter 可灵活切换，但推理服务需要支持相应加载方式，并确保每个请求使用正确基座和 adapter。

合并前后用同一输入比较输出和数值误差，并检查模型许可是否允许生成与再分发合并模型。

## 7. 动手任务：训练并评估一个 LoRA Adapter

1. 固定基座、tokenizer、SFT 数据和评估集。
2. 从 `r=8/16` 等小配置开始，记录 target modules 和可训练参数。
3. 训练并保存验证指标最佳的 checkpoint，而非最后一个。
4. 与基座、Prompt/RAG 基线比较任务质量和通用能力。
5. 检查拒答、引用、长度、重复和敏感行为是否退化。
6. 保存 adapter、基座版本、训练配置和评估报告。
7. 做一次合并与非合并推理对比，并记录模型体积和延迟。

## 本章掌握检查

- 我能解释冻结 W、低秩 BA 和 alpha/r 缩放。
- 我理解 rank、dropout 和 target modules 的权衡，不盲目调大。
- 我会检查可训练参数、基座兼容和 tokenizer 一致。
- 我根据验证任务指标选择 checkpoint，而非训练 loss。
- 我理解 adapter 与合并模型的部署差异和许可要求。

## 下一章预告

下一章学习 QLoRA：冻结量化基座、使用较高精度 LoRA 参数训练，并准确估算权重、优化器、激活和显存开销。
