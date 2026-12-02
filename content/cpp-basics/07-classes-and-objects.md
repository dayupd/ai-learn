# 类与对象：封装、构造和析构

类把“数据”和“围绕这些数据的操作”组织在一起。它的价值不是把变量换个地方放，而是让对象自己维护正确状态，让使用者不必知道内部细节。

## 本章目标

1. 定义类、创建对象并调用成员函数。
2. 用 `private` 和 `public` 设计清晰边界。
3. 使用构造函数和成员初始化列表建立有效对象。
4. 理解析构函数与对象离开作用域的关系。
5. 知道何时使用 `class`，何时简单的 `struct` 就足够。

## 1. 从散落的数据到对象

不使用类时，一个计数器可能散落着变量和操作：

```cpp
int value{0};
++value;
std::cout << value;
```

如果计数规则变复杂，任何能访问 `value` 的代码都可能破坏它。类可以把修改入口集中起来：

```cpp
class Counter {
public:
    explicit Counter(int initial) : value_{initial} {}

    void increment() {
        ++value_;
    }

    int value() const {
        return value_;
    }

private:
    int value_;
};
```

使用：

```cpp
Counter counter{10};
counter.increment();
std::cout << counter.value() << '\n';  // 11
```

外部代码不能直接写 `counter.value_ = -999`，只能通过公开接口操作。

## 2. 封装不是“全部生成 getter/setter”

`private` 默认隐藏内部数据，`public` 提供外部真正需要的操作。好的接口表达业务动作：

```cpp
counter.increment();
```

而不是把所有内部字段都暴露成读写函数。若每个私有成员都有公开的 `get/set`，封装往往只剩形式。

成员名末尾的下划线 `value_` 是一种常见命名约定，用来区分成员和局部变量，不是语言强制要求。

## 3. 构造函数：对象创建时建立状态

```cpp
explicit Counter(int initial) : value_{initial} {}
```

- 构造函数名与类名相同，没有返回类型。
- `: value_{initial}` 是成员初始化列表，直接用 `initial` 构造成员。
- `explicit` 防止单参数构造函数被用于意想不到的隐式转换。

优先在初始化列表中构造成员，而不是先默认构造再在函数体里赋值：

```cpp
// 推荐
Counter(int initial) : value_{initial} {}

// 不推荐作为习惯：先初始化 value_，随后又赋值一次
Counter(int initial) {
    value_ = initial;
}
```

对 `const` 成员、引用成员或没有默认构造函数的成员，初始化列表尤其重要。

## 4. `const` 成员函数

```cpp
int value() const;
```

末尾的 `const` 表示这个函数不会修改对象的非 `mutable` 成员。只读操作应标为 `const`，这样常量对象也能调用：

```cpp
const Counter counter{5};
std::cout << counter.value();  // 可以
// counter.increment();        // 不可以
```

这不是语法装饰，而是接口对调用者作出的承诺。

## 5. 析构函数：对象销毁时收尾

```cpp
class Tracer {
public:
    Tracer() {
        std::cout << "创建\n";
    }

    ~Tracer() {
        std::cout << "销毁\n";
    }
};

int main() {
    Tracer first;
    {
        Tracer second;
    }  // second 在这里销毁
}      // first 在这里销毁
```

析构函数通常不需要自己写。只有类直接管理某种资源时，才需要认真设计释放行为。现代 C++ 更推荐把资源交给 `vector`、`string`、文件流和智能指针等现成类型，这就是后面要讲的 RAII。

**析构函数不是用来打印日志的专属工具**，打印只是帮助观察生存期。

## 6. `class` 与 `struct`

两者主要区别是默认访问权限：

- `class` 默认 `private`。
- `struct` 默认 `public`。

常见约定：

```cpp
struct Contact {
    std::string name;
    std::string phone;
};
```

`Contact` 只是简单数据组合，可直接用 `struct`。若对象必须维护“余额不能凭空被改”“页数不能为负”等约束，则用类隐藏数据并提供受控操作。

## 7. 动手任务：设计 `Contact` 类

把简单 `Contact` 数据升级为类：

1. 私有成员：姓名、电话、备注。
2. 构造函数一次性建立三个成员。
3. 提供只读访问函数，并标为 `const`。
4. 提供 `updatePhone` 和 `updateNote`，不要提供任意修改姓名的接口。
5. 在 `main` 中创建对象、更新电话并输出信息。

思考验收：如果外部仍能通过某个公开函数绕过所有规则，你的封装是否真的有效？

## 本章检查清单

- 我能区分类的定义和由类创建的对象。
- 我只公开调用者需要的操作，而不是暴露全部字段。
- 我优先使用成员初始化列表。
- 我能给只读成员函数正确加上 `const`。
- 我知道析构函数与作用域结束有关，也明白大多数类不需要手写析构。

## 下一章预告

下一章完成第一个阶段项目：通讯录。它会把类、`vector`、函数、菜单循环和文件保存组合成一个真正能反复使用的小程序。
