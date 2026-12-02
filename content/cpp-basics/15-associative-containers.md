# 关联容器与哈希表

`vector` 适合按位置保存数据；当问题变成“按姓名查找”“是否已经出现”“每个词出现几次”，关联容器通常更自然。

## 本章目标

1. 使用 `set` 保存唯一键，使用 `map` 保存键值对应关系。
2. 区分有序容器和无序哈希容器。
3. 正确使用 `find`、`count`、`insert` 和 `erase`。
4. 理解 `map[key]` 可能自动插入元素。
5. 根据查找、排序和遍历需求选择容器。

## 1. `set`：只关心键是否存在

```cpp
#include <set>

std::set<std::string> names{};

auto [position, inserted] = names.insert("小明");
```

`insert` 返回迭代器和布尔值：`inserted` 表示是否真的插入了新元素。重复插入同名键不会制造第二份。

有序 `set` 遍历按键排序，查找、插入和删除通常为对数复杂度。

常用操作：

```cpp
names.find("小明");       // 找到返回迭代器，否则返回 names.end()
names.count("小明");     // set 中只能是 0 或 1
names.erase("小明");     // 按键删除，返回删除数量
```

判断存在优先使用 `find` 或 `count`，不要为了检查存在而先解引用 `end()`。

## 2. `map`：从键找到值

```cpp
#include <map>

std::map<std::string, int> scores{};
scores.insert({"小明", 80});
scores.insert_or_assign("小明", 90);
```

`insert_or_assign` 能明确表达“没有就插入，有就更新”。

查找：

```cpp
auto it = scores.find("小明");
if (it != scores.end()) {
    std::cout << it->first << "：" << it->second << '\n';
}
```

`it->first` 是键，`it->second` 是值。

### 小心 `operator[]`

```cpp
int value = scores["不存在的人"];
```

若键不存在，`operator[]` 会插入该键，并把映射值值初始化为 `0`。它不仅是读取，还可能改变容器。

合理用途之一是给默认值后再累加：

```cpp
std::map<std::string, int> counts{};
++counts[word];
```

只想读取时，使用 `find`；确定键存在且希望缺失时抛异常，可用 `at()`。

## 3. 无序哈希容器

```cpp
#include <unordered_map>

std::unordered_map<std::string, int> counts{};
++counts["apple"];
```

| 容器 | 常见查找复杂度 | 遍历顺序 |
|---|---|---|
| `map` / `set` | 通常为 O(log n) | 按键有序 |
| `unordered_map` / `unordered_set` | 平均 O(1)，最坏可退化 | 不保证按键排序 |

哈希容器依赖合适的哈希和相等比较。它不是任何数据量、任何操作下都更快；有序遍历、范围查询和稳定顺序仍是有序容器的优势。

## 4. 怎样选择

- 保存有序唯一键：`std::set`。
- 键到值且需要有序：`std::map`。
- 键到值且主要是精确查找：`std::unordered_map`。
- 数据主要按位置遍历：`vector` 仍可能更合适。
- 需要一键多值：了解 `multimap` 或 `unordered_multimap`，不要用重复键假设普通 `map` 会保存多份。

先按语义选择，再用真实数据测量性能。

## 5. 完整示例：词频统计

```cpp
#include <iostream>
#include <string>
#include <unordered_map>

int main() {
    std::unordered_map<std::string, int> counts{};
    std::string word{};

    while (std::cin >> word) {
        ++counts[word];
    }

    for (const auto& [word, count] : counts) {
        std::cout << word << "：" << count << '\n';
    }
}
```

结构化绑定 `const auto& [word, count]` 直接读出键值对。无序容器输出顺序不应被当作排序结果；需要排序时，把键复制到 `vector` 后排序，或改用有序容器。

## 6. 动手任务：商品库存

使用 `std::map<std::string, int>` 或无序版本实现：

1. 新商品入库：已有商品累加库存。
2. 出售商品：库存不足时拒绝，不允许变成负数。
3. 查询商品：不存在时明确提示，不能因查询而插入零库存记录。
4. 列出库存：有序版按名称输出。
5. 删除库存为零的商品，或明确选择保留零库存记录。

测试重复入库、部分出售、超量出售、查询不存在商品和删除后查询。

## 本章检查清单

- 我知道 `set` 保存唯一键，`map` 保存键值对。
- 我查找后会先比较返回值与 `end()`。
- 我只在允许默认插入时使用 `map[key]`。
- 我不会依赖哈希容器的遍历顺序。
- 我先按语义选容器，再考虑平均复杂度和实测性能。

## 下一章预告

关联容器替我们管理内部资源。下一章把同样的思想应用到自己的对象：通过 RAII 和智能指针明确所有权，让内存和其他资源在正确时机自动释放。
