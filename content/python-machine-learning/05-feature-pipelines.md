# 特征工程、ColumnTransformer 与 Pipeline

真实表格同时包含数值、类别、缺失和文本字段。专业做法是把转换和模型绑定成一个对象：训练时只从训练数据学习规则，预测时对新数据执行完全相同的转换。

## 本章目标

1. 区分数值、类别、时间和文本特征。
2. 使用 SimpleImputer、StandardScaler 和 OneHotEncoder。
3. 使用 ColumnTransformer 对不同列应用不同处理。
4. 用 Pipeline 防止预处理泄漏和训练/预测不一致。
5. 保存模型、特征清单和版本元数据，处理线上未知类别。

## 1. 特征类型决定转换

- 数值：金额、年龄、次数，可能需要填补、缩放和异常处理。
- 类别：城市、渠道、型号，通常需要编码，不能随意赋予大小关系。
- 时间：提取星期、月份、距某事件天数，但不能使用预测之后信息。
- 文本：可使用 TF-IDF 等向量化，后面按任务学习。

ID 通常只是标识，不应直接作为数值特征。高基数 ID 还可能让模型记住训练实体，无法泛化到新实体。

## 2. 数值与类别处理

```python
from sklearn.impute import SimpleImputer
from sklearn.pipeline import Pipeline
from sklearn.preprocessing import OneHotEncoder, StandardScaler

numeric_pipeline = Pipeline([
    ("imputer", SimpleImputer(strategy="median")),
    ("scaler", StandardScaler()),
])

categorical_pipeline = Pipeline([
    ("imputer", SimpleImputer(strategy="most_frequent")),
    ("encoder", OneHotEncoder(handle_unknown="ignore")),
])
```

中位数填补的参数由训练折学习。OneHotEncoder 把每个类别展开为指示列，`handle_unknown="ignore"` 允许推理时遇到训练未见类别，但结果是全零编码，可能丢失重要信息，应监控未知比例。

树模型不一定需要 StandardScaler，逻辑回归和距离模型通常更受益。转换应按模型需要选择。

## 3. ColumnTransformer

```python
from sklearn.compose import ColumnTransformer

numeric_features = ["age", "monthly_spend"]
categorical_features = ["city", "channel"]

preprocessor = ColumnTransformer([
    ("numeric", numeric_pipeline, numeric_features),
    ("categorical", categorical_pipeline, categorical_features),
])
```

默认未列出的字段会被丢弃，这可以防止 ID 和目标意外混入。若设置 `remainder="passthrough"`，必须清楚哪些额外列会进入，避免泄漏。

## 4. 绑定模型

```python
from sklearn.linear_model import LogisticRegression

model = Pipeline([
    ("preprocessor", preprocessor),
    ("classifier", LogisticRegression(max_iter=1000, random_state=42)),
])

model.fit(X_train, y_train)
validation_scores = model.predict_proba(X_valid)[:, 1]
```

`fit` 只在传入的训练数据上学习填补值、均值、类别列表和模型参数。`predict` 时只转换新数据，不重新拟合。

在交叉验证和网格搜索中直接传入这个完整 Pipeline，预处理会在每个训练折中重新拟合。

## 5. 特征工程与泄漏

目标编码、特征选择和统计聚合同样可能泄漏。例如用全数据计算“该类别平均流失率”会把测试标签带入训练。

任何依赖数据统计的步骤都应：

- 在训练折内拟合。
- 对验证/测试只 transform。
- 能随 Pipeline 保存。
- 在时间任务中只使用当时可见数据。

不要因为转换不在 StandardScaler 里就以为没有泄漏。

## 6. 保存与推理契约

```python
import joblib

joblib.dump(model, "model.joblib")
```

同时保存：

- 训练代码和依赖版本。
- 特征列名、顺序、类型和必填规则。
- 数据时间范围与拆分版本。
- 模型参数、阈值和评估结果。
- 模型版本和训练时间。
- 输入缺失、额外列、未知类别的处理策略。

加载不可信来源的 pickle/joblib 模型可能执行任意代码，只加载可信 artifact。生产部署优先使用受控模型仓库和校验。

推理入口先校验输入 schema，再调用同一个 Pipeline，不在线上另写一套手工预处理。

## 7. 动手任务：混合类型流失模型

1. 选择数值、类别、时间和明确排除字段。
2. 用 ColumnTransformer 分别处理缺失、缩放和类别编码。
3. 绑定逻辑回归并在交叉验证中评估。
4. 测试训练未见城市、缺失年龄、额外列和缺少必填列。
5. 保存 Pipeline、特征清单、阈值和指标。
6. 在新进程中加载模型，对同一批样例比较预测结果。
7. 记录未知类别比例，解释为什么 `ignore` 只是容错而不是免费解决。

## 本章掌握检查

- 我根据特征类型选择转换，不把 ID 默认当数值。
- 我的所有统计预处理都在训练折拟合。
- 我使用同一个 Pipeline 训练和推理。
- 我明确处理未知类别、缺失和 schema 变化。
- 我保存的不只是模型文件，还有特征、阈值、依赖和评估元数据。

## 下一章预告

下一章学习无监督学习：KMeans、标准化、轮廓系数、PCA 和异常检测，并理解“聚类编号不等于真实业务标签”。
