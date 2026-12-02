# 阶段项目：可保存的通讯录

这个项目把前七章串起来：菜单需要分支和循环，数据需要类与 `vector`，功能需要函数拆分，长期保存需要文件流。目标不是堆代码，而是做出一个关闭后重新打开仍保留联系人、可以重复使用的程序。

## 项目目标与验收

实现一个命令行通讯录，支持：

1. 新增联系人：姓名、电话、备注。
2. 列出全部联系人。
3. 按姓名精确查找。
4. 按姓名删除联系人。
5. 退出时保存，启动时自动加载。

完成标准：新增两个联系人并退出，重新运行后仍能看到；查找和删除有明确结果；空通讯录不会崩溃；文件不存在时能从空通讯录启动。

## 1. 先定数据结构

项目可以先使用简单数据类型：

```cpp
struct Contact {
    std::string name;
    std::string phone;
    std::string note;
};

std::vector<Contact> contacts{};
```

若你已完成上一章的 `Contact` 类，也可以使用自己的类。不要为了“面向对象”额外创造 `ContactManagerFactory` 之类没有实际职责的类型。

本版约定输入字段不含空格，先集中精力完成数据流。后续可以用 `std::getline` 或 `std::quoted` 支持空格。

## 2. 按职责拆函数

推荐接口：

```cpp
void addContact(std::vector<Contact>& contacts);
void listContacts(const std::vector<Contact>& contacts);
void findContact(const std::vector<Contact>& contacts);
void deleteContact(std::vector<Contact>& contacts);

void saveContacts(
    const std::vector<Contact>& contacts,
    const std::string& path
);

std::vector<Contact> loadContacts(const std::string& path);
```

观察参数：只读列表使用 `const&`，会增删数据的函数才使用可修改引用。

`main` 只负责显示菜单、读取选择并调用函数，不应同时承担文件解析和联系人打印。

## 3. 菜单循环

```cpp
bool running{true};

while (running) {
    std::cout << "\n1.新增 2.列表 3.查找 4.删除 5.保存并退出\n";
    int choice{};
    std::cin >> choice;

    if (choice == 1) {
        addContact(contacts);
    } else if (choice == 2) {
        listContacts(contacts);
    } else if (choice == 3) {
        findContact(contacts);
    } else if (choice == 4) {
        deleteContact(contacts);
    } else if (choice == 5) {
        saveContacts(contacts, "contacts.txt");
        running = false;
    } else {
        std::cout << "无效选择\n";
    }
}
```

输入非数字会导致 `std::cin` 进入失败状态。入门版本先按提示输入数字；工程阶段可加入输入恢复，但不要把“清除错误状态”和“丢弃错误输入”漏掉任何一步。

## 4. 新增、遍历与查找

新增：

```cpp
Contact contact{};
std::cin >> contact.name >> contact.phone >> contact.note;
contacts.push_back(contact);
```

列表和查找都使用范围 `for`。空列表直接输出“暂无联系人”，不要访问 `front()`。

删除可以先用下标循环找到位置，再：

```cpp
contacts.erase(contacts.begin() + index);
```

只允许在确认 `index` 有效后执行。也可以等 STL 算法章节学习后用 `std::remove_if` 改写；先保证当前版本正确。

## 5. 文件保存：覆盖写入当前完整状态

```cpp
#include <fstream>

void saveContacts(
    const std::vector<Contact>& contacts,
    const std::string& path
) {
    std::ofstream output{path};
    if (!output) {
        std::cout << "无法打开文件进行写入\n";
        return;
    }

    for (const auto& contact : contacts) {
        output << contact.name << ' '
               << contact.phone << ' '
               << contact.note << '\n';
    }
}
```

默认打开 `std::ofstream` 会截断旧文件，这正适合“保存当前完整列表”。不要每次保存都追加，否则同一联系人会被反复写入。

## 6. 启动时加载

```cpp
std::vector<Contact> loadContacts(const std::string& path) {
    std::ifstream input{path};
    std::vector<Contact> loaded{};

    if (!input) {
        return loaded;  // 第一次运行时文件不存在，从空列表开始
    }

    Contact contact{};
    while (input >> contact.name >> contact.phone >> contact.note) {
        loaded.push_back(contact);
    }

    return loaded;
}
```

`while (input >> ...)` 会在读取失败或到达文件末尾时停止。文件格式必须和保存格式一致：每行三个字段，字段内暂时不能含空格。

## 7. 调试顺序

不要一次写完后才运行：

1. 只做新增和列表，确认内存中的数据正确。
2. 加查找和删除，测试存在、不存在和空列表。
3. 加保存，打开 `contacts.txt` 检查内容。
4. 加加载，测试文件存在、文件不存在和空文件。
5. 最后接菜单，完成整个闭环。

每一步出错时，问题范围都很小；这就是分步开发的价值。

## 8. 必须通过的测试

- 首次启动：没有 `contacts.txt`，显示空列表。
- 新增后退出：文件中出现对应记录。
- 再次启动：记录自动恢复。
- 删除后退出：重新启动时被删记录不再出现。
- 重复姓名：明确约定允许重复，或在新增时拒绝；不能行为随意。
- 无效菜单：给出提示并继续。
- 保存失败：至少显示错误，不能假装保存成功。

## 可选择的升级

- 用 `std::getline` 支持带空格的姓名和备注。
- 查找改为忽略大小写或模糊匹配。
- 修改联系人电话，而不是删除后重加。
- 将文件格式换成 CSV，并处理逗号、引号等转义问题。

先完成基础版，再选择一项升级。不要同时改数据结构和文件格式。

## 本章检查清单

- 我的 `main` 没有把全部功能揉在一起。
- 我只在确认下标有效后访问或删除元素。
- 保存和加载使用同一种文件格式。
- 我实际完成了“关闭程序再打开”的持久化验收。
- 我能说出当前版本对输入和重复姓名的限制。

## 下一章预告

项目变大后，仅仅“能运行”不够。下一章系统学习对象生存期和调试方法，学会用断点、调用栈和最小复现定位问题。
