# 运算符重载与异常处理

运算符重载让自定义类型拥有自然的表达；异常处理让错误能跨函数传递。两者都应该让代码更清楚，而不是更奇怪。

## 本章目标

1. 为自定义类型实现语义明确的运算符。
2. 区分成员函数与非成员函数形式的常见运算符。
3. 使用 `throw`、`try`、`catch` 报告和处理错误。
4. 理解栈展开与 RAII 在异常安全中的作用。
5. 不把异常当成普通循环或随意跳转工具。

## 1. 什么时候值得重载运算符

若类型有自然、稳定、几乎不会误解的运算，例如时长相加：

```cpp
Duration total = first + second;
```

运算符重载才有价值。若 `+` 实际表示“删除账户”或“发送网络请求”，语法虽然简短，含义却令人惊讶，应使用有名字的普通函数。

原则：**保持原有直觉，不改变运算符优先级，不让隐藏副作用吓到人。**

## 2. 实现 `operator+`

```cpp
class Duration {
public:
    explicit Duration(int seconds) : seconds_{seconds} {
        if (seconds < 0) {
            throw std::invalid_argument{"seconds cannot be negative"};
        }
    }

    Duration operator+(const Duration& other) const {
        return Duration{seconds_ + other.seconds_};
    }

    int seconds() const {
        return seconds_;
    }

private:
    int seconds_;
};
```

`operator+` 不修改左右操作数，所以当前函数标为 `const`，参数使用 `const&`，返回一个新 `Duration`。

比较运算符通常也保持只读：

```cpp
bool operator==(const Duration& other) const {
    return seconds_ == other.seconds_;
}
```

## 3. 成员与非成员形式

成员形式：

```cpp
duration1 + duration2
```

可理解为在 `duration1` 上调用成员 `operator+`，`duration2` 作为参数。

输出流通常采用非成员形式，因为左侧是 `std::ostream`，不是我们的类：

```cpp
std::ostream& operator<<(std::ostream& output, const Duration& duration) {
    output << duration.seconds() << "s";
    return output;
}
```

返回 `output` 引用可以支持连续输出。不要为了少写几行而让所有运算符都变成友元；只有确实需要访问私有成员时才考虑。

## 4. 用异常报告无法就地解决的错误

构造函数无法通过返回值报告失败，可以抛出异常：

```cpp
#include <stdexcept>

if (seconds < 0) {
    throw std::invalid_argument{"seconds cannot be negative"};
}
```

调用者可以处理：

```cpp
try {
    Duration duration{-1};
} catch (const std::invalid_argument& error) {
    std::cout << "参数错误：" << error.what() << '\n';
}
```

通常按 `const&` 捕获异常，避免复制并保留多态信息。优先捕获具体类型；`catch (...)` 会捕获一切，也容易掩盖未知错误。

## 5. 栈展开与 RAII

异常抛出后，程序沿调用链寻找匹配的 `catch`。经过作用域时，已构造的局部对象会自动析构，这叫栈展开。

```cpp
void save() {
    std::ofstream output{"data.txt"};
    mightThrow();
}  // 即使 mightThrow 抛异常，output 也会正常析构
```

如果资源靠手工释放，异常路径很容易漏掉 `delete`、解锁或关闭操作。RAII 把释放绑定到析构，因此是异常安全的基础。

析构函数通常不应让异常逃出去，否则栈展开期间再次抛异常可能导致程序终止。

## 6. 异常不适合所有情况

- 构造函数发现对象无法建立有效状态：适合异常。
- 解析库遇到无法识别的输入：可以抛出带上下文的异常。
- 用户菜单偶尔输入错误：可以直接提示并重试，不一定要跨多层抛异常。
- 每轮循环都可能发生的普通事件：通常用返回值或状态表达更直接。

不要捕获异常后什么都不做。要么处理、要么补充上下文后重新抛出，要么让更合适的上层处理。

## 7. 动手任务：安全的时长类型

完善 `Duration`：

1. 保留负秒数检查。
2. 实现 `+`、`==` 和流输出。
3. 为“从分钟创建”添加静态函数 `fromMinutes`，检查负数。
4. 在 `main` 中分别测试合法对象、相加和负数异常。
5. 验证异常发生后，程序能给出提示并按设计继续或退出。

再讨论一个实际问题：`seconds_ + other.seconds_` 超出 `int` 范围怎么办？入门版可记录限制，进一步可改用更合适的类型并检查溢出。

## 本章检查清单

- 我只为语义自然的操作重载运算符。
- 我的 `operator+` 不修改操作数，并返回新对象。
- 我按 `const&` 捕获具体异常。
- 我理解异常路径会析构局部对象，RAII 能防止资源泄漏。
- 我不会用空 `catch` 把错误吞掉。

## 下一章预告

`Duration` 解决了特定类型的问题。下一章学习模板，让同一份算法或数据结构能安全地用于多种类型，并理解模板与运行时多态的区别。
