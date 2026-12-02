# 函数模板与类模板

模板让代码围绕“类型的共同行为”复用，而不是为 `int`、`double`、`std::string` 各复制一份。`std::vector<int>` 和 `std::vector<std::string>` 就是类模板的日常应用。

## 本章目标

1. 定义并调用函数模板。
2. 理解模板参数推导和显式指定类型。
3. 定义简单类模板，理解模板实例化。
4. 知道模板代码为什么通常放在头文件。
5. 区分模板与继承多态，避免过早抽象。

## 1. 函数模板

```cpp
template <typename T>
T larger(T first, T second) {
    return first < second ? second : first;
}
```

使用：

```cpp
larger(3, 7);          // T 推导为 int
larger(2.5, 1.2);      // T 推导为 double
larger(3, 2.5);        // 同一 T 无法同时匹配 int 和 double，推导失败
```

模板不是把参数变成“任意类型都能混用”的盒子。这里两个参数共用同一个 `T`，因此必须能推导成一致类型。

可以显式指定：

```cpp
larger<double>(3, 2.5);
```

此时 `3` 可转换为 `double`。显式转换是否合理，要看函数设计，而不是为了消掉报错随便强制转换。

## 2. 模板要求的是操作能力

```cpp
template <typename T>
T twice(T value) {
    return value + value;
}
```

这个模板要求 `T` 支持合适的 `+` 并能复制或移动返回结果。`int`、`double`、`std::string` 都可能满足，但并非任何类型都满足。

编译错误通常发生在实例化时，编译器会指出具体操作不支持。读模板报错时，先找到自己实例化的类型和第一个缺失操作，不要被整段模板展开信息吓住。

## 3. 类模板

```cpp
template <typename T>
class Box {
public:
    explicit Box(T value) : value_{std::move(value)} {}

    const T& value() const {
        return value_;
    }

private:
    T value_;
};
```

使用：

```cpp
Box<int> number{42};
Box<std::string> text{"hello"};
```

`Box<int>` 和 `Box<std::string>` 是不同的具体类型。编译器根据模板生成对应实例，这叫模板实例化。

`std::move` 在这里把传入对象移动到成员中，移动语义会在第 17 章详细讲。当前只需理解：它不是运行时移动内存地址，而是一种允许高效转移资源所有权的表达式。

## 4. 模板定义通常放在头文件

编译器使用模板时通常需要看到完整定义，而不仅是声明。因此入门项目常把模板声明和实现都放在 `.h`：

```cpp
// math_utils.h
#pragma once

template <typename T>
T larger(T first, T second) {
    return first < second ? second : first;
}
```

多个源文件包含它，再由编译器按需要实例化。大型项目会使用显式实例化等办法控制编译时间，初学阶段不必提前复杂化。

## 5. 模板与运行时多态不同

| 模板 | 继承与虚函数 |
|---|---|
| 主要在编译期确定具体类型和操作 | 运行时根据对象动态类型选择实现 |
| 不要求类型共享基类 | 需要遵循基类接口 |
| 常用于容器和泛型算法 | 常用于插件、图形对象等统一接口 |
| 不同实例是不同类型 | 不同派生对象可通过同一基类接口处理 |

模板不是继承的升级版，两者解决不同问题。

## 6. 不要过早抽象

若目前只有 `int` 和 `double` 两处简单逻辑，先写一个清晰模板可能合适；若不同类型实际处理流程差异很大，不要硬塞进一个充满分支的“万能模板”。

好模板有稳定的共同语义。例如“返回较大者”要求可比较，“保存一个值”要求能管理值。需求不清楚时，先写具体版本，再提取重复模式。

## 7. 动手任务：泛型统计函数

实现：

```cpp
template <typename T>
T sum(const std::vector<T>& values);
```

要求：

1. 空容器返回 `T{}`。
2. 用范围 `for` 累加。
3. 分别测试 `std::vector<int>` 和 `std::vector<double>`。
4. 解释为什么这个模板不适合直接用于所有 `std::string` 统计需求，尽管字符串支持 `+`。
5. 再实现 `largest`，空容器不要返回伪造最大值；可暂时抛出 `std::invalid_argument`，后续学习 `std::optional` 后可改进接口。

## 本章检查清单

- 我能读懂 `template <typename T>`。
- 我知道模板参数推导有一致性要求。
- 我能区分类模板和实例化后的具体类型。
- 我会优先从实例化类型和缺失操作阅读模板报错。
- 我不会把模板当成运行时多态或万能抽象工具。

## 下一章预告

下一章进入 STL 的核心结构：容器保存数据，迭代器提供统一访问方式，算法通过迭代器工作。理解这三者的分工，才算真正会用 STL。
