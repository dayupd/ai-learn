# 无监督学习：聚类、降维与异常检测

无监督学习没有标准答案标签，因此更需要业务解释和稳定性验证。聚类得到的 0、1、2 只是组编号，不自动等于“高价值客户”或“异常用户”。

## 本章目标

1. 理解聚类、降维和异常检测的任务差异。
2. 使用标准化、KMeans 和轮廓系数。
3. 使用 PCA 压缩和可视化，理解信息损失。
4. 检查聚类稳定性、特征贡献和业务可解释性。
5. 避免把无监督分组当成真实标签或因果结论。

## 1. 什么时候使用无监督学习

- 聚类：探索样本之间的相似分组。
- 降维：压缩特征、去噪或可视化高维数据。
- 异常检测：寻找与多数模式不同的样本，供审查。

它们常用于探索，不应未经验证直接触发高风险处罚或自动决策。

## 2. KMeans 与标准化

```python
from sklearn.cluster import KMeans
from sklearn.pipeline import make_pipeline
from sklearn.preprocessing import StandardScaler

clustering = make_pipeline(
    StandardScaler(),
    KMeans(n_clusters=3, n_init=20, random_state=42),
)
labels = clustering.fit_predict(X)
```

KMeans 基于距离，特征量纲会直接影响结果，通常需要标准化。它更适合近似凸形、大小相近的簇；复杂形状可能需要其他算法。

`n_init` 使用多个初始化降低偶然性，但仍要检查不同种子和时间段稳定性。

## 3. 怎样选择簇数量

```python
from sklearn.metrics import silhouette_score

for k in range(2, 8):
    candidate = make_pipeline(
        StandardScaler(),
        KMeans(n_clusters=k, n_init=20, random_state=42),
    )
    labels = candidate.fit_predict(X)
    print(k, silhouette_score(X, labels))
```

这里轮廓系数在原始 X 上计算，而模型使用标准化 X，口径不一致。应保存转换后的训练数据：

```python
scaler = StandardScaler()
X_scaled = scaler.fit_transform(X)
labels = KMeans(n_clusters=3, n_init=20, random_state=42).fit_predict(X_scaled)
score = silhouette_score(X_scaled, labels)
```

肘部法和轮廓系数只是参考，还需看每组规模、特征均值、业务动作和稳定性。不要只选分数最高但无法解释的组。

## 4. 解释聚类

对每个簇比较：

- 样本数量和占比。
- 各特征均值、中位数和分布。
- 与全体样本的差异。
- 不同时间和随机种子的稳定程度。
- 是否存在一个簇主要由缺失值或数据错误组成。

可以给簇起业务名称，但名称只是对特征的总结，不是新事实。例如“高频低消费组”必须确实由频率和消费数据支持。

## 5. PCA：降维与可视化

```python
from sklearn.decomposition import PCA

pca = PCA(n_components=2, random_state=42)
X_2d = pca.fit_transform(X_scaled)
print(pca.explained_variance_ratio_)
```

PCA 找最大方差方向，不保证保留对业务最重要的信息，也不使用标签。二维图可以辅助观察结构，但“图上分开”不等于能稳定部署分类器。

生产推理时保存同一个已拟合 PCA，只 `transform` 新数据，不重新拟合。

## 6. 异常检测的边界

异常不等于欺诈。新大客户、设备升级、节假日和采集错误都可能异常。

可用 Isolation Forest 等产生异常分数，再用已确认样例评估。没有标签时，不能把异常数量直接当成准确率；应先建立人工审核和反馈闭环。

阈值根据审核容量和风险选择，例如每天只审核最高风险的 100 条，并持续记录误报和漏报。

## 7. 动手任务：客户分群探索

1. 选择预测或分群时点可获得的业务特征，排除 ID 和结果后字段。
2. 处理缺失和异常，记录所有规则。
3. 标准化后尝试 K=2～7，比较轮廓系数和簇规模。
4. 使用多个随机种子检查分组稳定性。
5. 用 PCA 画二维图，但明确信息损失。
6. 为每组生成特征画像，不先起夸张名称。
7. 让业务人员审查样本，记录“可行动”“不可解释”和“需要更多数据”的结论。
8. 不用聚类编号直接做处罚或差别定价。

## 本章掌握检查

- 我理解聚类、降维和异常检测的不同目标。
- 我在同一标准化数据上训练聚类并计算轮廓系数。
- 我结合稳定性、规模和业务画像选择 K。
- 我理解 PCA 只保留方差方向，不保证业务重要信息。
- 我不把异常等同欺诈，也不把聚类编号当真实标签。

## 下一章预告

下一章进入 PyTorch：Tensor、Dataset/DataLoader、自动求导和训练循环，亲手完成前向、损失、反向、更新和验证。
