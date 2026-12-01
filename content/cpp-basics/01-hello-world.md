# 第一个程序

```cpp
#include <iostream>

int main() {
    std::cout << "Hello, World!" << std::endl;
    return 0;
}
```

编译运行：

```bash
g++ hello.cpp -o hello
./hello
```

## 每一行在干什么

- `#include <iostream>` —— 引入输入输出库（相当于 Python 的 `import sys`）
- `int main()` —— 程序入口，操作系统从这里开始执行
- `std::cout <<` —— 往标准输出写内容
- `return 0` —— 告诉操作系统「正常结束」

## 下一章预告

变量、类型、内存——C++ 和 Python 从这里开始分道扬镳。
