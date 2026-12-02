# 多线程基础：线程、互斥锁与原子变量

多线程不是简单地让代码“同时跑”。真正的难点是共享数据：两个线程交错读写时，结果可能依赖调度顺序，未同步的数据竞争甚至是未定义行为。

## 本章目标

1. 创建线程并正确等待其结束。
2. 识别数据竞争，区分原子变量与互斥锁的用途。
3. 使用 `lock_guard` 自动释放锁。
4. 理解条件变量为什么需要循环检查条件。
5. 避免死锁、悬垂捕获和把“线程安全”当成单个类型的附加属性。

## 1. 创建并等待线程

```cpp
#include <iostream>
#include <thread>

int main() {
    std::thread worker{[] {
        std::cout << "工作中\n";
    }};

    worker.join();
}
```

`join()` 等待线程完成。`std::thread` 对象销毁时若仍是 `joinable`（既没 `join` 也没 `detach`），程序会调用 `std::terminate`。

初学阶段优先 `join`，不要随意 `detach` 后让后台线程引用已经销毁的局部对象。C++20 的 `std::jthread` 能在析构时自动请求停止并等待，可作为后续升级。

## 2. 数据竞争不是普通逻辑错误

若两个线程同时访问同一对象，其中至少一个是写操作，又没有正确同步，就可能形成数据竞争：

```cpp
int counter{0};

// 多线程同时执行 ++counter，且没有同步：数据竞争
```

`++counter` 通常包含读取、加一、写回，交错执行会丢更新；而标准中的数据竞争还意味着未定义行为，不能只当成“数字偶尔不准”。

## 3. 简单计数可使用原子变量

```cpp
#include <atomic>
#include <thread>
#include <vector>

int main() {
    std::atomic<int> counter{0};
    std::vector<std::thread> workers{};

    for (int i{0}; i < 4; ++i) {
        workers.emplace_back([&counter] {
            for (int n{0}; n < 1000; ++n) {
                counter.fetch_add(1, std::memory_order_relaxed);
            }
        });
    }

    for (auto& worker : workers) {
        worker.join();
    }

    std::cout << counter.load() << '\n';  // 4000
}
```

这里 `counter` 的生存期覆盖所有线程，且主线程等待全部结束，因此引用捕获有效。

原子变量适合独立计数器、标志等简单共享状态。多个变量必须一起保持一致时，通常需要锁，而不是把每个变量分别改成 `atomic` 就完事。

## 4. 互斥锁保护一组不变量

```cpp
std::mutex mutex;
std::vector<int> values{};

void addValue(int value) {
    std::lock_guard<std::mutex> lock{mutex};
    values.push_back(value);
}
```

同一互斥锁保护对应共享数据，所有访问都必须遵守这个约定。`lock_guard` 在离开作用域时自动解锁，包括异常路径。

不要让一个线程用锁、另一个线程不用锁；锁只在大家共同遵守时有效。

## 5. 条件变量：等待状态变化

生产者消费者常使用 `std::condition_variable`。等待必须放在条件循环中：

```cpp
std::unique_lock<std::mutex> lock{mutex};
condition.wait(lock, [&] { return !queue.empty(); });
// 此时锁已重新获得，且谓词为 true
```

带谓词的 `wait` 能处理虚假唤醒和状态被其他线程改变的情况。仅写“收到通知就继续”不够可靠。

互斥锁保护队列和条件判断，条件变量负责等待/通知，两者职责不同。

## 6. 常见误区

- `shared_ptr` 的引用计数有同步，不代表它指向的对象可以任意并发读写。
- 标准容器支持一些并发只读场景，但通常不允许一个线程写、另一个线程无同步读写同一容器。
- 两把锁以不同顺序获取可能死锁；减少共享状态和缩小锁范围往往比堆锁更有效。
- 锁内执行很慢的 IO 会扩大争用；可先在锁内取得数据，再在锁外处理，但要保证数据生存期。
- 测试运行结果正确一次，不证明没有数据竞争；可使用 ThreadSanitizer 等工具辅助检测。

## 7. 动手任务：并行求和

把一个大 `vector<int>` 分成四段：

1. 主线程只读原容器，不在计算期间修改。
2. 每个工作线程只写自己的 `partialSums[index]`。
3. 启动所有线程后逐一 `join`。
4. 主线程等待结束后累加四个部分。
5. 与单线程结果比较，并测试空容器、不足 4 个元素和不能整除的情况。

这个版本利用“每个线程写不同元素”避免共享同一计数器。随后可尝试原子计数器版本，比较哪个任务更适合锁或原子操作。

## 本章检查清单

- 我的 `std::thread` 在销毁前一定会 `join` 或有明确替代设计。
- 我能识别无同步的共享读写是数据竞争。
- 我根据“单个原子状态”还是“多个变量的一致性”选择原子变量或锁。
- 我使用 RAII 锁，并让条件变量等待带谓词。
- 我不会把一次正确输出当成线程安全证明。

## 下一章预告

语法和并发代码都需要工程手段保障。下一章学习 CMake、单元测试、编译警告和 Sanitizer，把“我看过没问题”变成可重复执行的验收。
