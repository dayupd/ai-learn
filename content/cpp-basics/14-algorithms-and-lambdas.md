# 泛型算法、函数对象与 Lambda

手写循环能做所有事，但标准算法能直接表达“排序、查找、计数、转换”等意图。Lambda 则让我们把一小段定制规则写在算法旁边。

## 本章目标

1. 使用 `sort`、`find_if`、`count_if`、`transform` 和 `accumulate`。
2. 看懂 Lambda 的捕获、参数和函数体。
3. 区分按值捕获与按引用捕获，避免悬垂引用。
4. 理解算法返回迭代器或结果的常见约定。
5. 在“普通循环”和“算法 + Lambda”之间做可读性选择。

## 1. 常用算法

```cpp
#include <algorithm>
#include <numeric>
#include <vector>

std::vector<int> scores{80, 95, 60, 72};

std::sort(scores.begin(), scores.end());
auto found = std::find_if(
    scores.begin(), scores.end(),
    [](int score) { return score >= 90; }
);

int excellent = std::count_if(
    scores.begin(), scores.end(),
    [](int score) { return score >= 90; }
);

int total = std::accumulate(scores.begin(), scores.end(), 0);
```

算法通常不拥有容器，只操作传入范围。调用排序后，原容器顺序会改变；不希望修改原数据时，先复制或选择不修改的算法。

`accumulate` 的初始值还决定累加类型：

```cpp
std::accumulate(values.begin(), values.end(), 0);     // 按 int 累加
std::accumulate(values.begin(), values.end(), 0.0);   // 按 double 累加
```

处理平均值时，这个细节会影响结果。

## 2. Lambda 的结构

```cpp
[](int score) { return score >= 60; }
```

可拆成：

```text
[捕获列表](参数列表) { 函数体 }
```

Lambda 是可调用的函数对象。它可以赋给 `auto` 变量：

```cpp
auto isPass = [](int score) { return score >= 60; };
bool result = isPass(80);
```

返回类型通常由编译器推导，不必为了形式完整强行写出。

## 3. 捕获局部变量

```cpp
int threshold{60};

auto isGood = [threshold](int score) {
    return score >= threshold;
};
```

`[threshold]` 是按值捕获，Lambda 保存一份副本。

```cpp
auto addScore = [&total](int score) {
    total += score;
};
```

`[&total]` 是按引用捕获，操作原变量。必须保证调用 Lambda 时 `total` 仍存活。

不推荐默认捕获 `[=]` 或 `[&]` 作为所有代码的习惯，因为读者不易看出依赖了什么。显式列出捕获更清晰。

## 4. 不要把悬垂捕获交给以后执行

```cpp
auto makeBadChecker() {
    int threshold{60};
    return [&threshold](int score) {
        return score >= threshold;
    };
}
```

返回的 Lambda 仍引用已销毁的局部变量，之后调用会产生未定义行为。若 Lambda 需要比局部作用域活得更久，应按值捕获，或明确管理被引用对象的所有权。

异步任务和多线程中，这个问题尤其常见。

## 5. `transform`：把输入映射为输出

```cpp
std::vector<int> input{1, 2, 3};
std::vector<int> output(input.size());

std::transform(
    input.begin(), input.end(),
    output.begin(),
    [](int value) { return value * value; }
);
```

`transform` 不自动为输出扩容。这里先让 `output` 具有足够元素；也可以使用 `std::back_inserter(output)` 从空容器追加，但需要包含 `<iterator>` 并理解插入迭代器。

## 6. 算法还是手写循环

优先算法的情况：它恰好表达常见意图，团队都熟悉，例如 `sort`、`count_if`。

普通循环更合适的情况：一轮中有多项相互关联的状态更新、复杂提前退出，或者算法组合反而难以阅读。

不要为了“函数式风格”把简单逻辑拆成五层嵌套 Lambda。可读性比风格标签重要。

## 7. 动手任务：成绩报告

对一组 `int` 成绩完成：

1. 用 `count_if` 统计及格人数。
2. 用 `accumulate` 计算总分和 `double` 平均分。
3. 用 `sort` 复制一份成绩并降序排列；降序比较用 Lambda 实现。
4. 用 `find_if` 找到第一个满分，并正确处理“没有满分”。
5. 测试空容器，避免平均分除零。

最后选择一个算法改回普通循环，比较哪个版本更容易读懂，不要求所有场景都使用算法。

## 本章检查清单

- 我知道算法接收的是范围，不拥有容器。
- 我能写出带参数和显式捕获的 Lambda。
- 我理解按值捕获副本、按引用捕获原对象。
- 我不会让按引用捕获的 Lambda 比原对象活得更久。
- 我使用 `accumulate` 时会注意初始值类型，使用 `transform` 时会准备输出空间。

## 下一章预告

下一章学习 `map`、`set` 和哈希容器，解决按姓名查找、去重、统计词频等问题，并比较有序与无序容器的选择。
