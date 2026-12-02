# 工程质量：CMake、测试与 Sanitizer

“在我的电脑上跑过一次”不是可靠验收。工程质量的目标是让构建、测试和错误检查可以重复执行，让别人也能得到同样结果。

## 本章目标

1. 用 CMake 描述一个多文件 C++17 项目。
2. 为纯逻辑函数编写单元测试，区分测试与手工输入。
3. 开启有用警告，并理解警告不等于错误。
4. 使用 AddressSanitizer、UndefinedBehaviorSanitizer 和 ThreadSanitizer 辅助检测问题。
5. 为项目建立最小但有效的验收流程。

## 1. 项目结构

```text
expense_tracker/
├── CMakeLists.txt
├── include/
│   └── expense.h
├── src/
│   ├── expense.cpp
│   └── main.cpp
└── tests/
    └── expense_test.cpp
```

头文件放公开声明，源文件放实现，测试与程序入口分开。`main` 越薄，业务逻辑越容易独立测试。

## 2. 最小 CMake 配置

```cmake
cmake_minimum_required(VERSION 3.16)
project(expense_tracker LANGUAGES CXX)

add_library(expense_lib src/expense.cpp)
target_include_directories(expense_lib PUBLIC include)
target_compile_features(expense_lib PUBLIC cxx_std_17)

if(MSVC)
    target_compile_options(expense_lib PRIVATE /W4)
else()
    target_compile_options(expense_lib PRIVATE -Wall -Wextra -pedantic)
endif()

add_executable(expense_app src/main.cpp)
target_link_libraries(expense_app PRIVATE expense_lib)
```

`add_library` 把业务逻辑单独构建，`main.cpp` 只链接它。`target_compile_features(... cxx_std_17)` 表达所需标准；不要把全局设置撒到不相关目标上。

常见构建：

```bash
cmake -S . -B build
cmake --build build
```

生成器、编译器和可执行文件具体位置由平台决定，先看构建输出，不要死记一个路径。

## 3. 单元测试测什么

优先测试不依赖终端和文件的纯逻辑：

- 金额从元转换为分。
- 分类合计。
- 按编号删除。
- 输入范围校验。
- 空容器和极值。

使用 GoogleTest 时，一个测试类似：

```cpp
#include <gtest/gtest.h>
#include "expense.h"

TEST(ExpenseTest, EmptyListHasZeroTotal) {
    std::vector<Expense> expenses{};
    EXPECT_EQ(totalCents(expenses), 0);
}
```

测试名描述行为，断言检查一个明确结果。不要只写“调用后不崩溃”，还要验证返回值、容器变化和错误路径。

GoogleTest 可通过包管理器或 CMake `FetchContent` 引入；网络与代理条件不同，先把测试逻辑写清，再选择适合你环境的依赖方式。

## 4. Sanitizer 是运行时检查工具

在支持这些工具的 GCC/Clang 环境中，可用调试构建：

```bash
g++ -std=c++17 -g -fno-omit-frame-pointer \
    -fsanitize=address,undefined main.cpp -o app
./app
```

- AddressSanitizer：辅助发现越界、释放后使用、部分泄漏等。
- UndefinedBehaviorSanitizer：辅助发现多类未定义行为。
- ThreadSanitizer：辅助发现数据竞争，通常使用单独的 `-fsanitize=thread` 构建。

不要把 ASan 与 TSan 随意合并为一次构建；按工具文档分别运行。工具只能发现实际执行到且能识别的问题，因此需要测试覆盖错误路径。

Windows 的 MSVC、MinGW、WSL 对各类 Sanitizer 支持不同，遇到不可用时应确认工具链支持，不是盲目复制命令。

## 5. 警告与测试怎样配合

- `-Wall -Wextra -pedantic`：在编译时发现可疑写法。
- 单元测试：验证业务行为。
- Sanitizer：在运行时检查特定内存、未定义行为或并发问题。
- 代码审查：发现设计和需求层面的误解。

它们互相补充，不能互相替代。初学项目不必立刻把所有警告当错误（`-Werror`），否则第三方库或编译器升级可能阻塞构建；自己的代码应先把警告逐项理解并清理。

## 6. 最小验收流程

每次提交前执行：

```text
1. 干净配置与构建
2. 编译警告检查
3. 全部单元测试
4. 核心功能的固定手工场景
5. 涉及内存/并发的改动运行对应 Sanitizer
```

把命令写进脚本或项目说明，避免依赖记忆。以后接 CI 时，只需让服务器重复同一套命令。

## 7. 动手任务：给记账本建立质量闭环

1. 把业务逻辑拆为 `expense_lib`，菜单入口只保留输入输出。
2. 添加至少 5 个单元测试：空账本、分类合计、删除成功、删除失败、金额边界。
3. 用 CMake 完成一次干净构建。
4. 处理自己代码中的所有常见警告。
5. 在支持的环境运行 ASan/UBSan，并记录工具、命令和结果。
6. 写一个 `README`，让另一个人只按说明就能构建和测试。

## 本章检查清单

- 我的业务逻辑不依赖 `main` 才能测试。
- 我的测试验证具体结果和边界，不只检查“没崩”。
- 我能区分编译警告、单元测试和 Sanitizer 的作用。
- 我不会因为工具没报错就声称程序完全没有问题。
- 我的项目有可重复的构建与验收命令。

## 下一章预告

最后一章不再平均学习所有方向，而是选择后端、嵌入式或游戏中的一个完成作品，把语言知识转化为能展示、能测试、能说明取舍的项目。
