# PyTorch：张量、自动求导与训练循环

深度学习框架不会替你解决数据和评估问题，但会让模型构建、梯度计算和硬件加速更可控。本章亲手写训练循环，理解每一步为什么存在。

## 本章目标

1. 使用 Tensor、Dataset 和 DataLoader 组织输入。
2. 定义神经网络、损失函数和优化器。
3. 理解 `zero_grad → forward → loss → backward → step`。
4. 正确切换 `train()`、`eval()` 和 `torch.no_grad()`。
5. 保存模型状态、配置和随机种子，避免只保存一次运行结果。

## 1. Tensor 与数据类型

```python
import numpy as np
import torch

X_train_array = np.array([[0.0, 1.0], [1.0, 0.0]], dtype=np.float32)
y_train_array = np.array([[0.0], [1.0]], dtype=np.float32)

X_train = torch.from_numpy(X_train_array)
y_train = torch.from_numpy(y_train_array)
```

神经网络输入通常使用 `float32`，二分类目标在这里也使用浮点并保留 `(样本数, 1)` 形状。类别索引分类则可能使用 `long` 和 CrossEntropyLoss，损失与标签类型必须匹配。

打印 `shape` 和 `dtype`，不要把 `(N,)` 与 `(N,1)` 的隐式广播当成安全行为。

## 2. Dataset 与 DataLoader

```python
from torch.utils.data import DataLoader, TensorDataset

train_dataset = TensorDataset(X_train, y_train)
train_loader = DataLoader(train_dataset, batch_size=2, shuffle=True)
```

Dataset 定义如何取一个样本，DataLoader 负责批处理、打乱和加载。训练集通常 shuffle，验证和测试不需要 shuffle。

真实项目的数据拆分和预处理应先完成；DataLoader 的 shuffle 不是训练测试拆分。

## 3. 定义模型

```python
from torch import nn

model = nn.Sequential(
    nn.Linear(2, 16),
    nn.ReLU(),
    nn.Linear(16, 1),
)
```

输入最后一维必须是 2，对应两个特征。最后一层不加 Sigmoid，配合 `BCEWithLogitsLoss`，它会在内部以更稳定的方式处理 logits。

模型层数、神经元和激活函数都是待验证选择，不是越多越深越好。简单表格任务应先与逻辑回归和树模型基线比较。

## 4. 损失与优化器

```python
criterion = nn.BCEWithLogitsLoss()
optimizer = torch.optim.Adam(model.parameters(), lr=1e-3)
```

损失衡量当前批次预测与目标的差距，优化器根据梯度更新参数。学习率是重要超参数，应在验证流程选择。

不要对训练集损失使用测试数据反向传播；测试集永远不调用 `backward` 或 `step`。

## 5. 训练循环

```python
model.train()

for epoch in range(10):
    for batch_X, batch_y in train_loader:
        optimizer.zero_grad()       # 清除上一批梯度
        logits = model(batch_X)     # 前向计算
        loss = criterion(logits, batch_y)
        loss.backward()             # 计算本批梯度
        optimizer.step()            # 更新参数
```

PyTorch 默认累积梯度，因此每批通常先 `zero_grad`。顺序可理解为“清旧梯度 → 算输出 → 算损失 → 算新梯度 → 更新”。

只打印最后一个 batch loss 不足以理解训练；应累计整个 epoch 的损失，并同时计算验证指标。

## 6. 验证与推理

```python
model.eval()

with torch.no_grad():
    logits = model(X_train)
    probabilities = torch.sigmoid(logits)
    predictions = (probabilities >= 0.5).float()
```

`eval()` 改变 Dropout、BatchNorm 等层的行为；`no_grad()` 关闭梯度记录，减少验证内存与计算。两者职责不同，验证通常都需要。

阈值 0.5 只是示例，实际应在验证集选择并冻结。

## 7. 设备、保存与复现

```python
device = torch.device("cuda" if torch.cuda.is_available() else "cpu")
model = model.to(device)
```

批次数据也要 `.to(device)`，模型和输入必须在同一设备。GPU 可用不代表小模型一定更快，数据传输也有成本。

保存：

```python
torch.save(model.state_dict(), "model.pt")
```

加载时先创建相同结构模型，再 `load_state_dict`，并设为 eval。模型文件只从可信来源加载。

记录 Python、NumPy、PyTorch 和数据随机种子，以及库版本、设备、模型结构、批次、学习率、epoch、数据哈希和指标。完全跨硬件确定性可能需额外设置且有性能成本，应如实记录复现范围。

## 8. 动手任务：二分类神经网络

使用教学数据集或 sklearn `make_classification`：

1. 先拆分训练、验证和测试，预处理只拟合训练。
2. 使用 TensorDataset 和 DataLoader，验证集不打乱。
3. 定义一个小型 MLP，使用 BCEWithLogitsLoss。
4. 每轮记录训练损失和验证 PR-AUC/召回率。
5. 验证使用 `eval()` 和 `no_grad()`，不更新参数。
6. 与逻辑回归基线比较，神经网络没有优势就明确记录。
7. 保存最佳验证模型的 state_dict、结构配置和阈值。
8. 在新进程加载并对同一批样例比较输出，测试保存加载一致性。

## 本章掌握检查

- 我能解释输入 shape、dtype 与损失函数的匹配。
- 我理解 DataLoader 的 shuffle 不是数据拆分。
- 我掌握清梯度、前向、损失、反向和更新的顺序。
- 我知道 `eval()` 与 `no_grad()` 的不同作用。
- 我保存结构、权重、配置、阈值和数据版本，并与基线公平比较。

## 下一章预告

最后一章完成可复现机器学习项目：问题定义、数据拆分、基线、Pipeline、评估、模型保存、推理契约和模型卡。
