# 数组与字符串：固定长度、不可变与文本处理

数组和字符串是最常用的数据载体。数组长度固定、下标严格；String 不可变，任何修改都产生新字符串。理解这两点能避免大量越界、性能和内容比较错误。

## 本章目标

1. 创建、遍历和复制数组，正确处理下标与长度。
2. 使用二维数组和 Arrays 工具类。
3. 理解 String 不可变、equals 和内容构建。
4. 使用 StringBuilder、split 和文本块。
5. 识别 null、空字符串、Unicode 和排序修改原数组等问题。

## 1. 数组创建与索引

```java
int[] scores = {80, 92, 75};
int[] emptySlots = new int[5]; // 5 个 int，默认值都是 0

System.out.println(scores.length);
System.out.println(scores[0]);
System.out.println(scores[scores.length - 1]);
```

合法下标是 `0` 到 `length - 1`。访问 `scores[scores.length]` 会抛出 `ArrayIndexOutOfBoundsException`。

数组长度创建后固定，不能像列表一样 append。需要动态数量时使用 ArrayList，集合章节会详细学习。

## 2. 遍历与统计

```java
static double average(int[] values) {
    if (values == null || values.length == 0) {
        throw new IllegalArgumentException("数组不能为空");
    }

    long total = 0;
    for (int value : values) {
        total += value;
    }
    return (double) total / values.length;
}
```

增强 for 直接读取元素。若需要修改指定位置：

```java
for (int index = 0; index < scores.length; index++) {
    scores[index] += 5;
}
```

增强 for 中的 `for (int score : scores) score += 5` 只修改循环变量，不会修改原数组。

## 3. Arrays、复制与排序

```java
import java.util.Arrays;

int[] copy = Arrays.copyOf(scores, scores.length);
Arrays.sort(copy);

System.out.println(Arrays.toString(scores));
System.out.println(Arrays.toString(copy));
```

`Arrays.sort(copy)` 原地修改 copy。排序前复制可保留原顺序。

`Arrays.toString` 用于打印内容；直接 `System.out.println(scores)` 只会得到对象表示，不是完整元素。

## 4. 二维数组

```java
int[][] matrix = {
    {1, 2, 3},
    {4, 5, 6}
};

for (int[] row : matrix) {
    for (int value : row) {
        System.out.print(value + " ");
    }
    System.out.println();
}
```

Java 二维数组本质是“数组的数组”，每行长度可以不同。遍历时不要假设所有行等长，使用每行自己的 `row.length`。

## 5. String 不可变与内容比较

```java
String text = " Java ";
String cleaned = text.trim();
String upper = cleaned.toUpperCase();

System.out.println(text);     // 原对象仍有空格
System.out.println(cleaned);  // Java
```

方法返回新字符串，若要保留结果必须保存返回值。

```java
String first = new String("java");
String second = new String("java");
System.out.println(first == second);      // false
System.out.println(first.equals(second)); // true
```

业务中始终用 equals 比较字符串内容，不依赖字符串驻留。

## 6. StringBuilder 与文本处理

频繁拼接：

```java
StringBuilder builder = new StringBuilder();
for (String name : List.of("Ann", "Bob")) {
    if (builder.length() > 0) {
        builder.append(", ");
    }
    builder.append(name);
}
String result = builder.toString();
```

拆分：

```java
String line = "Java,Python,C++";
String[] languages = line.split(",");
```

`split` 参数是正则表达式，不是普通字符语义；`.`、`|` 等需要转义。空尾字段和空输入要按业务检查。

文本块适合多行 SQL 或 JSON：

```java
String json = """
    {"name": "小明", "age": 18}
    """;
```

文本块仍需保证实际 JSON 转义和内容合法。

## 7. null、空字符串与 Unicode

- `null`：没有引用对象。
- `""`：长度为 0 的字符串。
- `"   "`：包含空白，不等于空。

可使用 `text == null || text.isBlank()` 判断缺失文本。`isBlank` 处理 Unicode 空白，但仍需先处理 null。

Java `length()` 返回 UTF-16 代码单元数，某些 emoji 和补充字符可能占两个代码单元。普通业务长度校验可以接受这一约定，但处理精确用户感知字符数时需使用代码点或专业库。

## 8. 动手任务：成绩单文本分析器

1. 使用 int 数组保存成绩，计算数量、总分、平均分、最高和最低。
2. 排序前复制数组，保留原始输入顺序。
3. 使用 StringBuilder 生成成绩报告。
4. 读取逗号分隔姓名， trim 后过滤空字符串。
5. 使用 equals 查找指定课程，不使用 ==。
6. 测试空数组、单元素、重复成绩、含空格姓名和非法范围。
7. 输出 UTF-8 中文与 emoji，解释 length 和用户视觉字符数可能不同。

## 本章掌握检查

- 我知道数组长度固定，合法下标到 length-1。
- 我理解增强 for 修改循环变量不会改数组元素。
- 我能使用 Arrays.copyOf/sort/toString，并知道排序原地修改。
- 我使用 String 不可变和 equals，不依赖 ==。
- 我能用 StringBuilder、split、文本块，并区分 null、空和空白。

## 下一章预告

下一章进入面向对象：类、对象、封装、构造器、this、static、访问控制和对象引用。
