# 条件、Switch 与循环

控制流决定程序“什么时候做什么”。重点不是背语法，而是让条件顺序、边界和循环退出都可预测，避免死循环和漏掉分支。

## 本章目标

1. 使用比较、逻辑运算和布尔表达式。
2. 使用 `if/else` 和现代 switch 表达分支。
3. 使用普通 for、增强 for 和 while。
4. 正确使用 break、continue 和循环变量。
5. 处理空输入、范围边界和非法菜单。

## 1. 条件与分支顺序

```java
int score = 75;

if (score < 0 || score > 100) {
    System.out.println("分数无效");
} else if (score >= 90) {
    System.out.println("优秀");
} else if (score >= 60) {
    System.out.println("及格");
} else {
    System.out.println("需要努力");
}
```

分支按顺序执行，命中后跳过后续。先排除非法范围，再判断高分，避免宽条件遮住更具体条件。

`&&` 和 `||` 使用短路规则：

```java
if (name != null && name.length() > 0) {
    System.out.println(name);
}
```

左侧为 false 时不会执行右侧，因此可避免这里的空指针。逻辑条件应明确括号，不让优先级影响可读性。

## 2. 字符串比较使用 equals

```java
String command = "quit";

if (command.equals("quit")) {
    System.out.println("退出");
}
```

`==` 对引用类型比较是否指向同一对象，不是比较内容。若 command 可能为 null，可用常量调用：

```java
if ("quit".equals(command)) {
    // command 为 null 时也安全
}
```

## 3. 现代 switch

```java
String role = "admin";
String permission = switch (role) {
    case "admin" -> "全部权限";
    case "editor" -> "编辑权限";
    case "viewer" -> "只读权限";
    default -> "未知角色";
};
```

箭头形式不需要传统 `break`，可作为表达式返回值。对于多个合法值：

```java
int days = switch (month) {
    case 1, 3, 5, 7, 8, 10, 12 -> 31;
    case 4, 6, 9, 11 -> 30;
    case 2 -> 28; // 闰年规则需要额外逻辑
    default -> throw new IllegalArgumentException("月份无效");
};
```

不要把示例中的 2 月固定规则当完整日历实现。

## 4. for 与增强 for

```java
for (int i = 0; i < 5; i++) {
    System.out.println(i);
}
```

`i < 5` 包含 0 到 4。数组或集合已知元素时优先增强 for：

```java
String[] names = {"Ann", "Bob"};
for (String name : names) {
    System.out.println(name);
}
```

确实需要下标时再使用普通 for。不要在增强 for 中随意修改正在遍历集合的结构，并发修改异常会在集合章节说明。

## 5. while 与退出条件

```java
int attempts = 0;
while (attempts < 3) {
    System.out.println("尝试一次");
    attempts++;
}
```

每个 while 都要说明哪个状态变化会让条件最终为 false。

输入菜单：

```java
Scanner scanner = new Scanner(System.in);
while (true) {
    String command = scanner.nextLine().trim();
    if ("q".equalsIgnoreCase(command)) {
        break;
    }
    System.out.println("继续处理：" + command);
}
```

`while (true)` 适合持续服务，但退出分支必须清楚。非法输入需要提示并继续，不能默认转换一定成功。

## 6. break、continue 与嵌套循环

```java
for (int number = 0; number < 10; number++) {
    if (number % 2 == 0) {
        continue;
    }
    if (number > 7) {
        break;
    }
    System.out.println(number);
}
```

`continue` 跳过本轮，`break` 结束当前循环。嵌套循环中只影响当前层；需要从多层复杂退出时，可提取方法并使用 return，而不是滥用标签。

## 7. 动手任务：成绩统计与菜单

1. 循环读取成绩，输入 `q` 结束。
2. 使用 `Integer.parseInt` 转换，暂时测试合法数字；非法数字留到异常章完善。
3. 拒绝小于 0 或大于 100 的成绩。
4. 统计数量、总分、平均分和最高分，空列表不计算平均分。
5. 使用 switch 实现新增、列表、统计和退出菜单。
6. 测试空输入、边界 0/100、非法范围、重复成绩和正常退出。
7. 记录每个循环的退出条件，检查没有无意死循环。

## 本章掌握检查

- 我能正确排列条件，并使用短路避免空指针。
- 我使用 equals 比较字符串内容。
- 我能用现代 switch 返回值，并处理 default。
- 我能选择普通 for、增强 for 和 while。
- 我的循环有明确退出，break/continue 不会意外跳错层。

## 下一章预告

下一章用方法拆分控制流，讲清参数、返回值、重载、按值传递、作用域和递归。
