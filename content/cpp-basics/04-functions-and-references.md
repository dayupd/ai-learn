# 函数、参数传递、引用与作用域

函数的作用不只是“少写几遍代码”，更重要的是给一个明确任务起名字。好的函数让 `main` 像目录一样清楚，也让错误更容易定位。

## 本章目标

1. 定义并调用带参数、带返回值的函数。
2. 区分值传递、常量引用和可修改引用。
3. 理解局部变量的作用域，避免依赖全局变量。
4. 把简单程序拆成声明、定义和调用三个部分。

## 1. 一个函数由什么组成

```cpp
int add(int a, int b) {
    return a + b;
}
```

- `int`：返回值类型。
- `add`：函数名。
- `(int a, int b)`：参数列表。
- `return a + b`：把结果交回调用者。

调用：

```cpp
int result{add(2, 3)};
std::cout << result << '\n';
```

如果函数只执行动作、不产生结果，可以使用 `void`：

```cpp
void printWelcome() {
    std::cout << "欢迎\n";
}
```

`void` 函数不需要返回一个值；普通非 `void` 函数则必须保证各条路径都返回对应类型。

## 2. 值传递：函数拿到副本

```cpp
void addOne(int value) {
    ++value;
}

int main() {
    int number{10};
    addOne(number);
    std::cout << number << '\n';  // 仍然是 10
}
```

实参 `number` 被复制给形参 `value`，函数修改的是副本。对 `int` 这样的简单类型，值传递通常直接、清晰。

## 3. 引用：不复制对象本身

引用是已有对象的别名，声明时使用 `&`。

### 常量引用：避免复制，但不允许修改

```cpp
void printName(const std::string& name) {
    std::cout << name << '\n';
}
```

`std::string` 可能很长，值传递会产生复制。`const std::string&` 表示“直接读原对象，但这个函数不会修改它”。这是传递大型只读对象的常见方式。

### 可修改引用：函数明确改变调用者的对象

```cpp
void addOne(int& value) {
    ++value;
}
```

此时调用 `addOne(number)` 会把 `number` 改为 11。

可修改引用不是“让代码更高级”的技巧。若函数的自然职责就是计算并返回新值，优先写：

```cpp
int incremented(int value) {
    return value + 1;
}
```

只有需要表达“就地修改这个对象”时，才使用非 `const` 引用。

## 4. 参数与返回值怎样选择

| 需求 | 常见选择 |
|---|---|
| 小型数值输入 | 值传递，如 `int` |
| 大型对象只读 | `const T&` |
| 明确修改原对象 | `T&`，函数名要说清修改行为 |
| 产生一个结果 | 使用返回值 |
| 可选或可能不存在的对象 | 后面再学习指针、`std::optional` 等工具 |

不要为了避免复制，就把所有参数都写成可修改引用；那会丢失 `const` 带来的保护。

## 5. 作用域：名字在哪里有效

```cpp
int main() {
    int total{0};

    if (true) {
        int count{3};
        total += count;
    }

    // std::cout << count;  // 错误：count 已离开作用域
    std::cout << total << '\n';
}
```

`count` 只在自己的花括号内有效。较小的作用域能减少误修改和命名冲突。

全局变量在整个程序中共享，任何函数都可能修改它，容易让结果难以追踪。学习阶段可以用 `const` 全局常量表示固定配置，但应避免可变的全局状态。

## 6. 声明与多文件拆分

调用函数前，编译器需要先知道它的名字、参数和返回类型。函数声明只描述接口：

```cpp
int add(int a, int b);
```

定义则提供函数体。项目变大后，常把声明放入 `.h`、定义放入 `.cpp`：

```cpp
// math_utils.h
#pragma once

int add(int a, int b);
```

```cpp
// math_utils.cpp
#include "math_utils.h"

int add(int a, int b) {
    return a + b;
}
```

```cpp
// main.cpp
#include <iostream>
#include "math_utils.h"

int main() {
    std::cout << add(2, 3) << '\n';
}
```

一起编译：

```bash
g++ -std=c++17 -Wall -Wextra -pedantic main.cpp math_utils.cpp -o app
```

`#pragma once` 用来防止同一头文件在一次编译中被重复包含。主流编译器都支持它；更后面的工程章节还会介绍构建管理。

## 7. 动手任务：判断质数

编写函数：

```cpp
bool isPrime(int n);
```

要求：

1. 小于 2 的数不是质数。
2. 2 是质数。
3. 用循环检查可能的因数，不要只硬编码几个答案。
4. `main` 只负责输入、调用和输出。
5. 至少测试 `-1`、`0`、`1`、`2`、`17`、`18`。

进阶优化：只需要检查到 `i <= n / i`，避免使用 `i * i <= n` 可能带来的整数溢出。先写出版本，再通过测试确认优化没有改变结果。

## 本章检查清单

- 我能从函数签名看出它需要什么、返回什么。
- 我知道值传递会复制，常量引用只读原对象。
- 我不会为了“方便”随意使用可修改引用或全局变量。
- 我能解释局部变量离开花括号后为什么不能继续访问。
- 我能把简单函数拆到头文件和源文件中。

## 下一章预告

单个变量和函数还不够处理一组数据。下一章学习 `std::string`、`std::vector` 和数组，让程序能保存并遍历一组内容。
