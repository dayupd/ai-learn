# 监督学习：基线、逻辑回归与树模型

监督学习从带标签样本学习映射。专业流程不是直接试最复杂模型，而是先建立简单基线，再用可解释模型和更强模型比较，所有比较都使用同一验证方案。

## 本章目标

1. 区分回归与分类，并建立简单基线。
2. 使用 scikit-learn 的 `fit`、`predict`、`predict_proba`。
3. 理解逻辑回归、决策树和随机森林的适用特点。
4. 使用 Pipeline 保证预处理和模型一起训练。
5. 用验证集公平比较，不因训练分数高就判断模型好。

## 1. 回归与分类

- 回归：预测房价、销售额、等待时长等连续值。
- 分类：预测是否流失、垃圾邮件、疾病类别等离散标签。

多分类与多标签不同：多分类每个样本一个类别，多标签每个样本可同时有多个标签。标签结构决定损失和指标。

先确认业务成本：漏报和误报是否同等严重？不同答案会影响模型和阈值选择。

## 2. 为什么需要基线

基线提供最低可接受参照：

```python
from sklearn.dummy import DummyClassifier

baseline = DummyClassifier(strategy="most_frequent")
baseline.fit(X_train, y_train)
baseline_score = baseline.score(X_valid, y_valid)
```

不平衡分类中，永远预测多数类可能得到很高准确率。复杂模型若只比基线好一点，可能不值得部署和维护。

回归可使用 `DummyRegressor(strategy="mean")` 或中位数基线。简单业务规则也应作为候选基线。

## 3. 逻辑回归：分类而非普通回归

```python
from sklearn.linear_model import LogisticRegression
from sklearn.pipeline import make_pipeline
from sklearn.preprocessing import StandardScaler

model = make_pipeline(
    StandardScaler(),
    LogisticRegression(max_iter=1000, random_state=42),
)
model.fit(X_train, y_train)

predictions = model.predict(X_valid)
probabilities = model.predict_proba(X_valid)[:, 1]
```

逻辑回归输出可解释为类别的线性决策边界，`predict_proba` 给出模型估计分数，不保证天然就是完全校准的真实概率。

标准化常与逻辑回归配合。`Pipeline` 确保每轮交叉验证只用当前训练折拟合标准化。

`max_iter` 增大只是在给优化器更多迭代机会；不收敛时也要检查特征尺度、异常值和数据问题。

## 4. 决策树与随机森林

```python
from sklearn.ensemble import RandomForestClassifier

forest = RandomForestClassifier(
    n_estimators=300,
    max_depth=None,
    min_samples_leaf=2,
    random_state=42,
    n_jobs=-1,
)
forest.fit(X_train, y_train)
```

单棵决策树可解释但容易过拟合；随机森林通过多棵树和随机性提高稳定性，常能处理非线性和交互，不依赖相同意义的标准化。

参数不是越深越好。`max_depth`、`min_samples_leaf` 等需要在验证集或交叉验证中选择。

树模型的特征重要性不等于因果，也可能偏好高基数或相关特征；解释时需谨慎。

## 5. 训练分数与泛化

```text
训练误差低、验证误差高：可能过拟合
训练误差和验证误差都高：可能欠拟合、特征不足或标签噪声大
```

应同时记录训练和验证指标，但不要根据测试集反复选模型。

模型比较固定：

- 同一数据拆分。
- 同一评估指标。
- 同一预处理约束。
- 同一随机种子或多种子稳定性检查。
- 记录训练时间、推理时间和模型大小，不只比较准确率。

## 6. 选择模型时考虑维护

逻辑回归通常更快、更易解释和部署；随机森林能捕捉更多非线性，但模型更大、行为更难解释。

复杂模型只有在验证指标、业务收益和稳定性上确实优于基线时才值得采用。线上还需考虑缺失值、未知类别、特征分布变化和模型更新。

## 7. 动手任务：客户流失模型比较

1. 使用上一章固定拆分，不重新随机切。
2. 建立多数类基线和简单业务规则基线。
3. 训练带标准化的逻辑回归。
4. 训练随机森林，限制必要的过拟合风险。
5. 在训练与验证集分别记录指标和耗时。
6. 只根据验证结果选择一个候选，不查看最终测试集。
7. 写出选择理由：指标、业务成本、可解释性、推理成本和稳定性，而非“森林听起来更强”。

## 本章掌握检查

- 我先建立 Dummy 或业务规则基线。
- 我使用 Pipeline 将预处理和模型绑定。
- 我理解逻辑回归是分类模型，概率分数可能需要校准。
- 我比较训练与验证表现，识别过拟合和欠拟合。
- 我综合业务成本、泛化、解释和维护选择模型。

## 下一章预告

下一章深入评估：混淆矩阵、精确率、召回率、F1、ROC/PR、MAE/RMSE 和交叉验证，并理解阈值与不平衡数据。
