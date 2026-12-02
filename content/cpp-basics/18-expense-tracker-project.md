# 综合项目：命令行记账本

这是第二个完整项目，重点不再是语法本身，而是把数据模型、输入校验、STL 算法、文件持久化和测试组织成一个可靠程序。

## 项目目标与验收

实现以下功能：

1. 新增支出：日期、分类、金额、备注。
2. 列出全部支出。
3. 按日期或分类筛选。
4. 统计总支出和各分类合计。
5. 按金额或日期排序。
6. 删除指定编号的记录。
7. 启动加载、退出保存。

完成标准：金额计算没有明显的浮点误差；删除只影响指定编号；筛选不改变原数据；重新启动后记录一致；空列表和错误输入有明确反馈。

## 1. 数据模型：金额用整数“分”保存

```cpp
struct Expense {
    int id;
    std::string date;       // 先约定为 YYYY-MM-DD
    std::string category;
    long long amountCents;  // 金额以分保存
    std::string note;
};
```

不要默认用 `double` 做精确财务累计。二进制浮点不能精确表示所有十进制小数，连续累计会出现误差。

输入元时可以读取字符串并解析到分，或在入门版读取 `double` 后用 `std::llround(value * 100)` 转为分。更严格的财务系统应使用十进制金额类型，不能把浮点方案当成最终标准。

输出时再格式化：

```cpp
std::cout << expense.amountCents / 100 << '.'
          << std::setw(2) << std::setfill('0')
          << std::abs(expense.amountCents % 100);
```

处理负数时要同时注意整数部分和余数符号。入门版可禁止支出金额为负，退款单独设计类型。

## 2. 编号与存储

```cpp
std::vector<Expense> expenses{};
int nextId{1};
```

新增时使用当前 `nextId`，随后递增。编号需要一起保存和加载；启动时令 `nextId` 大于已有最大编号，避免重启后重复。

不要拿 `vector` 下标当永久编号：删除中间元素后，下标会变化，用户记录和文件引用都会混乱。

## 3. 功能拆分

推荐函数：

```cpp
void addExpense(std::vector<Expense>& expenses, int& nextId);
void listExpenses(const std::vector<Expense>& expenses);
void listByCategory(const std::vector<Expense>& expenses);
bool deleteById(std::vector<Expense>& expenses, int id);
long long totalCents(const std::vector<Expense>& expenses);

void saveExpenses(const std::vector<Expense>& expenses, const std::string& path);
std::vector<Expense> loadExpenses(const std::string& path);
```

`deleteById` 返回是否找到并删除，菜单据此输出结果。查询函数使用 `const&`，不应因为“显示一下”就修改容器。

## 4. 用算法实现筛选和统计

分类合计：

```cpp
std::map<std::string, long long> byCategory{};

for (const auto& expense : expenses) {
    byCategory[expense.category] += expense.amountCents;
}
```

这里 `map` 同时提供键值统计和按分类名称排序。`amountCents` 与总计都使用 `long long`，降低大金额累计溢出风险。

筛选时不必删除原列表中的其他记录：

```cpp
for (const auto& expense : expenses) {
    if (expense.category == target) {
        // 输出匹配项
    }
}
```

排序前若不希望改变主列表顺序，先复制：

```cpp
auto sorted = expenses;
std::sort(sorted.begin(), sorted.end(),
    [](const Expense& a, const Expense& b) {
        return a.amountCents < b.amountCents;
    });
```

这里 Lambda 按 `const&` 接收，避免比较时复制整条记录。

## 5. 文件格式与兼容

入门版可以继续使用空白分隔，并约定字段不含空格。更实用的版本应支持带空格备注：

- 使用 `std::getline` 配合明确分隔符，并处理转义。
- 或使用 `std::quoted` 保存字符串字段。
- 不建议在未处理逗号和引号转义时声称支持完整 CSV。

保存时同时写入 `nextId` 或根据最大编号恢复。加载失败要区分“文件不存在”和“文件内容损坏”，不能都静默当成空账本，否则用户可能误以为数据丢失后又覆盖旧文件。

## 6. 实施顺序

1. 只实现新增、列表和总金额。
2. 加编号删除，测试删首项、中间项和不存在编号。
3. 加分类统计和筛选。
4. 加排序，确认原列表是否按设计保持不变。
5. 加保存加载，验证金额、编号和分类都完整恢复。
6. 最后完善输入校验和带空格备注。

每一步都保留一组固定测试数据，避免后面修改破坏前面功能却毫无察觉。

## 7. 必须通过的测试

| 场景 | 期望 |
|---|---|
| 空账本统计 | 总支出为 0，不访问首元素 |
| 新增 0.10 和 0.20 元 | 合计准确显示 0.30 元 |
| 超量或非法金额 | 拒绝并提示，不写入容器 |
| 删除不存在编号 | 返回 false，其他记录不变 |
| 分类无结果 | 显示无记录，不创建空分类 |
| 重启程序 | 数据完整，下一编号不重复 |
| 文件损坏 | 明确警告，不直接覆盖旧数据 |

## 可选升级

- 收入与支出分离，余额由记录计算。
- 按月份汇总，严谨处理日期而不是只做字符串比较。
- 导出 CSV，并正确处理分隔符和引号。
- 为金额解析、分类统计和删除函数添加自动测试。

## 本章检查清单

- 我没有用 `double` 直接承担精确财务累计。
- 永久编号与 `vector` 下标无关。
- 查询和排序不会意外破坏主列表。
- 文件损坏不会被我静默当成空账本覆盖。
- 我通过固定测试数据验证了主要功能和边界条件。

## 下一章预告

两个项目已经覆盖“怎么写出来”。进阶阶段首先精选《Effective C++》中仍然实用的设计原则，学习怎样让接口更难被误用、对象更容易维护。
