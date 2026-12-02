# 模型评估：分类、回归、阈值与交叉验证

模型指标必须回答业务问题。准确率不是通用答案；一次划分也不是稳定结论。评估需要结合类别比例、错误成本、阈值和不同数据切片的稳定性。

## 本章目标

1. 从混淆矩阵理解精确率、召回率和 F1。
2. 区分 ROC-AUC 与 PR-AUC，并处理不平衡分类。
3. 使用 MAE、RMSE 和 R² 评估回归。
4. 用交叉验证和 Pipeline 评估稳定性。
5. 在验证集选择阈值，测试集只做最终确认。

## 1. 混淆矩阵

二分类：

- TP：正类预测正确。
- FP：把负类误报为正类。
- TN：负类预测正确。
- FN：漏掉真实正类。

```python
from sklearn.metrics import (
    accuracy_score,
    confusion_matrix,
    precision_score,
    recall_score,
    f1_score,
)

predictions = model.predict(X_valid)
print(confusion_matrix(y_valid, predictions))
print("precision", precision_score(y_valid, predictions))
print("recall", recall_score(y_valid, predictions))
print("f1", f1_score(y_valid, predictions))
```

精确率问“预测为正的有多少是真的”，召回率问“真实正类找回了多少”。欺诈检测可能重视召回，垃圾邮件可能更在意正常邮件误伤；具体阈值由业务成本决定。

F1 是精确率和召回率的调和平均，但不包含 TN，也不能代替所有业务指标。

## 2. ROC-AUC 与 PR-AUC

```python
from sklearn.metrics import average_precision_score, roc_auc_score

scores = model.predict_proba(X_valid)[:, 1]
roc = roc_auc_score(y_valid, scores)
pr = average_precision_score(y_valid, scores)
```

ROC-AUC 衡量跨阈值的排序能力；正负极不平衡时，ROC 可能看起来很好，而 PR 更聚焦正类质量。

AUC 高不等于当前阈值下业务效果一定好，也不等于概率已校准。仍需检查实际阈值、成本、校准和不同人群表现。

## 3. 回归指标

```python
from sklearn.metrics import mean_absolute_error, mean_squared_error, r2_score

mae = mean_absolute_error(y_valid, predictions)
rmse = mean_squared_error(y_valid, predictions) ** 0.5
r2 = r2_score(y_valid, predictions)
```

- MAE：平均绝对误差，与原目标同单位，容易解释。
- RMSE：更惩罚大误差，也与原目标同单位。
- R²：相对均值基线的解释程度，可小于 0，不是“准确率百分比”。

根据业务是否害怕极端误差选择 MAE/RMSE，并检查误差随金额、地区或时间的分布。

## 4. 交叉验证

```python
from sklearn.model_selection import cross_validate
from sklearn.pipeline import make_pipeline
from sklearn.preprocessing import StandardScaler
from sklearn.linear_model import LogisticRegression

pipeline = make_pipeline(StandardScaler(), LogisticRegression(max_iter=1000))
scores = cross_validate(
    pipeline,
    X_train_valid,
    y_train_valid,
    cv=5,
    scoring=["precision", "recall", "f1"],
)
```

预处理必须放在 Pipeline 内，防止每个验证折的信息提前参与标准化。

数据有分组时使用 GroupKFold，时间数据使用时间序列切分；不能机械 `cv=5` 随机折。报告各折均值、标准差和最差表现，不只报最高一次。

## 5. 阈值选择

默认 0.5 不一定符合业务：

```text
提高阈值 → 通常减少误报，也可能增加漏报
降低阈值 → 通常提高召回，也可能增加误报
```

在验证集画 PR 曲线或计算不同阈值下的成本，选择满足约束的方案。例如“召回率至少 90% 时，使误报数尽量低”。

冻结阈值后，在测试集评估一次。不要根据测试集再调阈值。

## 6. 分组与公平性检查

整体指标可能掩盖少数群体失败。按地区、设备、时间段或合法可用的群体分别检查：

- 样本量。
- 精确率、召回率和误报率。
- 缺失和输入质量。
- 置信区间或波动。

涉及敏感群体和公平性时遵守隐私、伦理和法规，不收集无必要的敏感属性，也不把指标差异直接归因于群体本质。

## 7. 动手任务：流失模型评估报告

1. 输出混淆矩阵、精确率、召回率、F1、ROC-AUC 和 PR-AUC。
2. 与多数类基线比较，解释提升是否有业务意义。
3. 在验证集画阈值与精确率/召回率关系，选择满足业务约束的阈值。
4. 使用正确交叉验证报告均值、标准差和最差折。
5. 按时间段和主要渠道分组检查表现。
6. 冻结模型和阈值后，在测试集做最终一次评估。
7. 写出模型何时不应自动决策，以及需要人工复核的场景。

## 本章掌握检查

- 我能用混淆矩阵解释误报和漏报。
- 我不会在不平衡数据上只看准确率或 ROC-AUC。
- 我理解回归指标的单位与 R² 的含义。
- 我的交叉验证使用正确分组或时间策略，并绑定 Pipeline。
- 我在验证集选阈值，测试集只最终确认，并检查不同切片表现。

## 下一章预告

下一章把数值和类别特征处理整合进 ColumnTransformer 与 Pipeline，处理缺失、未知类别、训练保存和线上推理一致性。
