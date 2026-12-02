# RAII 与智能指针

内存泄漏、重复释放和忘记解锁，本质上都是“获取与释放没有可靠配对”。RAII 的解决办法是：**用对象管理资源，让析构函数在离开作用域时自动释放。**

## 本章目标

1. 理解 RAII 和资源所有权的含义。
2. 默认使用 `std::unique_ptr` 表达独占所有权。
3. 仅在确实共享所有权时使用 `std::shared_ptr`。
4. 使用 `std::weak_ptr` 打破共享所有权环。
5. 区分拥有对象的智能指针与只观察对象的引用、裸指针。

## 1. RAII 不只是智能指针

你已经用过的 RAII 类型包括：

- `std::vector`：析构时释放自己的元素存储。
- `std::string`：管理字符串资源。
- `std::ofstream`：析构时关闭文件。
- `std::lock_guard`：析构时释放锁，多线程章节会使用。

```cpp
void writeData() {
    std::ofstream output{"data.txt"};
    output << "hello";
}  // 正常返回或异常离开，文件都由对象负责关闭
```

资源获取与对象构造绑定，释放与析构绑定，因此不需要每条返回路径都手工清理。

## 2. `unique_ptr`：一个明确所有者

```cpp
#include <memory>
#include <string>

struct Book {
    std::string title;
};

auto book = std::make_unique<Book>(Book{"C++"});
```

`unique_ptr` 不能被复制：

```cpp
// auto second = book;  // 错误：复制会造成所有权不清
```

可以显式转移：

```cpp
auto second = std::move(book);
// 此时 second 拥有对象，book 为空，不应再解引用 book
```

优先使用 `std::make_unique`，而不是自己 `new` 后再包装。

### 函数怎样接收

```cpp
void printBook(const Book& book);  // 只观察，不涉及所有权

void storeBook(std::unique_ptr<Book> book);  // 接收并保存所有权
```

只使用对象时，不要为了“它是智能指针管理的”就让所有函数都接收智能指针引用。用 `const Book&` 让接口更通用。

## 3. `shared_ptr`：确实需要共享才使用

```cpp
auto first = std::make_shared<Book>(Book{"C++"});
auto second = first;  // 两者共享同一个对象的所有权
```

最后一个拥有者销毁时，对象才被释放。复制 `shared_ptr` 有引用计数和同步成本，也掩盖了所有权关系，因此不要把它当作默认指针。

`use_count()` 可帮助学习和调试，但不应依赖瞬时计数做关键业务决策，尤其在多线程中。

## 4. 循环引用与 `weak_ptr`

若 A 用 `shared_ptr` 拥有 B，B 又用 `shared_ptr` 拥有 A，即使没有外部使用，它们也可能互相保持存活，形成循环引用。

`weak_ptr` 只观察共享对象，不延长其生存期：

```cpp
std::weak_ptr<Book> weak = first;

if (auto observed = weak.lock()) {
    // lock 成功时得到临时的 shared_ptr，可安全使用 observed
} else {
    // 对象已经被释放
}
```

`lock()` 返回的 `shared_ptr` 在使用期间保证对象存活。不要直接解引用 `weak_ptr`。

常见设计是“一个方向的父对象拥有子对象，反方向用 `weak_ptr` 观察”，而不是双方强拥有。

## 5. 裸指针还能不能用

可以，但默认只表示观察：

```cpp
void printTitle(const Book* book) {
    if (book != nullptr) {
        std::cout << book->title << '\n';
    }
}
```

调用：

```cpp
printTitle(first.get());
```

`.get()` 返回观察用裸指针，**绝不能对它 `delete`**，也不能让它比拥有者活得更久。若对象必然存在，传 `const Book&` 通常更直接。

## 6. 实用决策顺序

1. 能直接创建局部对象，就不动态分配。
2. 需要动态对象且只有一个所有者：`unique_ptr`。
3. 多个对象必须共同延长生存期：`shared_ptr`。
4. 只观察：`T&`、`const T&` 或可空的 `T*`。
5. 共享环中的反向观察：`weak_ptr`。

这套规则也适用于文件、锁、套接字等资源，不只是堆内存。

## 7. 动手任务：管理多态形状

把第 10 章形状程序升级为动态对象版本：

1. 基类 `Shape` 保留虚析构和纯虚 `area()`。
2. 使用 `std::vector<std::unique_ptr<Shape>>` 保存形状。
3. 用 `std::make_unique<Rectangle>`、`std::make_unique<Circle>` 添加对象。
4. 用范围 `for` 和 `const auto&` 遍历并计算面积。
5. 实现 `double totalArea(const std::vector<std::unique_ptr<Shape>>&)`，只读容器，不转移所有权。
6. 尝试复制一个 `unique_ptr`，观察并解释编译错误，再删除错误实验。

不需要使用 `shared_ptr`，因为这里 vector 是唯一所有者。

## 本章检查清单

- 我能解释 RAII 为什么同时适用于正常返回和异常路径。
- 我默认优先考虑直接对象或 `unique_ptr`。
- 我用 `std::move` 显式转移 `unique_ptr`，不会继续解引用已转移指针。
- 我不会把 `shared_ptr` 当万能替代品，并能用 `weak_ptr` 打破环。
- 我从不对 `.get()` 返回的观察指针调用 `delete`。

## 下一章预告

智能指针的行为依赖拷贝和移动规则。下一章讲清拷贝构造、移动构造、特殊成员函数，以及“零法则”为什么能省掉大量容易出错的代码。
