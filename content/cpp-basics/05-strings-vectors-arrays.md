# 字符串、vector 和数组

前面的程序一次只处理一个值。真实程序更常处理“一组数据”：一段文字、一组成绩、一份联系人列表。本章学习三个最常用工具：`std::string`、`std::vector` 和 `std::array`。

## 本章目标

1. 对字符串执行输入、拼接、遍历和长度检查。
2. 用 `std::vector` 保存数量会变化的一组同类型数据。
3. 用范围 `for` 遍历容器，避免手工操作下标。
4. 理解下标越界，并知道 `[]` 与 `.at()` 的区别。
5. 区分可变长 `vector` 与固定长度 `std::array`。

## 1. `std::string`：处理一段文字

```cpp
#include <iostream>
#include <string>

int main() {
    std::string name{"小明"};
    std::string greeting{"你好，" + name};

    std::cout << greeting << '\n';
    std::cout << "是否为空：" << std::boolalpha << greeting.empty() << '\n';
}
```

常用操作：

| 操作 | 用途 |
|---|---|
| `s.empty()` | 是否为空 |
| `s.size()` | 字符单元数量；UTF-8 中文通常占多个字节，不等于肉眼看到的汉字数 |
| `s1 + s2` | 生成拼接后的新字符串 |
| `s += text` | 把内容追加到原字符串 |
| `s1 == s2` | 比较内容是否相同 |

用范围 `for` 遍历字符：

```cpp
for (char ch : name) {
    std::cout << ch << '\n';
}
```

这只是逐字节遍历的入门写法。中文 UTF-8 字符可能由多个字节组成，不要把它当成“每次输出一个完整汉字”。

## 2. `std::vector`：可变长的一组数据

```cpp
#include <vector>

std::vector<int> scores{80, 92, 75};
scores.push_back(88);
```

`push_back` 在末尾追加元素。容器会管理自己的存储空间，不需要手工分配内存。

常用操作：

```cpp
scores.empty();    // 是否为空
scores.size();     // 元素数量
scores[0];         // 第一个元素，下标从 0 开始
scores.front();    // 第一个元素，容器不能为空
scores.back();     // 最后一个元素，容器不能为空
scores.clear();    // 删除所有元素
```

遍历所有元素：

```cpp
for (int score : scores) {
    std::cout << score << '\n';
}
```

这里的 `score` 是每个 `int` 元素的副本。遍历大型对象且只读时，可以使用：

```cpp
for (const auto& item : items) {
    // 只读使用 item
}
```

`auto` 让编译器推导元素类型，`const&` 避免复制并禁止修改。遍历 `int` 时直接按值更简单。

## 3. 下标与越界

```cpp
std::vector<int> values{10, 20, 30};
std::cout << values[1];  // 20
```

有效下标是 `0` 到 `size() - 1`。空容器连下标 `0` 都没有。

- `values[i]`：不做边界检查，越界会产生未定义行为。
- `values.at(i)`：做边界检查，越界会抛出 `std::out_of_range` 异常。

不要因为 `.at()` 能抛异常就把越界当正常流程。首先保证下标逻辑正确；在调试不信任的下标时，`.at()` 更容易暴露错误。

## 4. `std::array`：编译期确定长度

```cpp
#include <array>

std::array<int, 3> coordinates{10, 20, 30};
```

它表示固定为 3 个 `int`。长度是类型的一部分，没有 `push_back`。

简单选择：

- 数量运行时会变化：`std::vector`。
- 数量固定且已知：`std::array`。
- 初学阶段不使用 C 风格数组 `int a[10]` 作为默认方案；标准容器能提供统一接口。

## 5. 完整示例：成绩统计

```cpp
#include <iostream>
#include <vector>

double average(const std::vector<int>& scores) {
    if (scores.empty()) {
        return 0.0;
    }

    int sum{0};
    for (int score : scores) {
        sum += score;
    }

    return static_cast<double>(sum) / scores.size();
}

int main() {
    std::vector<int> scores{};
    int count{};

    std::cout << "请输入成绩数量：";
    std::cin >> count;

    for (int i{0}; i < count; ++i) {
        int score{};
        std::cin >> score;
        scores.push_back(score);
    }

    std::cout << "平均分：" << average(scores) << '\n';
    std::cout << "记录数：" << scores.size() << '\n';
}
```

`static_cast<double>(sum)` 显式把 `sum` 转为 `double`，避免整数除法。实际项目还应验证 `count` 非负、输入成功以及成绩范围；这些检查可以在动手任务中补上。

## 6. 动手任务：成绩分析器

在示例基础上增加函数：

```cpp
int highest(const std::vector<int>& scores);
int lowest(const std::vector<int>& scores);
int passedCount(const std::vector<int>& scores);
```

要求：

1. 空列表时不要访问 `front()`、`back()` 或下标。
2. 输入负数成绩数量时给出提示，不继续读取。
3. 输出平均分、最高分、最低分和及格人数。
4. 测试空列表、一个元素和多个元素三种情况。

## 本章检查清单

- 我知道字符串的 `size()` 不一定等于汉字个数。
- 我能用 `push_back` 和范围 `for` 处理 `vector`。
- 我记得下标从 0 开始，并会先检查容器是否为空。
- 我能说出 `[]` 与 `.at()` 的差异。
- 我能根据数量是否固定选择 `vector` 或 `std::array`。

## 下一章预告

容器帮我们管理存储，但 C++ 仍允许直接观察地址。下一章学习指针、`const` 和对象生存期，理解“数据在哪里”以及“什么时候还能安全访问”。
