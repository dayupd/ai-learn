# 集合框架：List、Set、Map 与迭代器

集合框架解决动态数量、唯一性、键值查找和排序。选择集合时先考虑语义和访问模式，不要只背“ArrayList 快、LinkedList 插入快”这种过度简化结论。

## 本章目标

1. 区分 Collection 与 Map 的层次关系。
2. 使用 List、Set、Map 及常见实现。
3. 理解 ArrayList、LinkedList、HashMap、TreeMap 的适用场景。
4. 使用迭代器、排序和不可变集合。
5. 避免边遍历边删除、哈希键可变和集合顺序误判。

## 1. 集合层次

```text
Collection
├── List：有序、允许重复、按下标访问
├── Set：唯一成员
└── Queue/Deque：队列和双端操作

Map：独立的键值映射体系，不是 Collection 子接口
```

使用接口声明变量：

```java
List<String> names = new ArrayList<>();
Set<String> tags = new HashSet<>();
Map<String, Integer> scores = new HashMap<>();
```

这样可替换实现，调用者只依赖需要的能力。

## 2. List：顺序与位置

```java
List<String> names = new ArrayList<>();
names.add("小明");
names.add("小红");
names.add("小明");

System.out.println(names.get(0));
System.out.println(names.size());
```

ArrayList 基于动态数组，随机访问和顺序遍历通常高效；扩容会复制数组。LinkedList 节点不连续，仍有指针和缓存开销，不能仅凭“中间插入 O(1)”就默认更快——找到插入位置本身可能需要遍历。

需要频繁随机访问和遍历时，ArrayList 通常是更好默认选择；实际性能以测量为准。

## 3. Set：唯一性

```java
Set<String> tags = new HashSet<>();
tags.add("java");
tags.add("backend");
tags.add("java");

System.out.println(tags.size()); // 2
```

HashSet 不保证业务排序，TreeSet 按比较顺序组织，LinkedHashSet 保留插入顺序。唯一性依赖 equals/hashCode。

自定义对象作为 HashSet 元素时，必须正确实现 equals/hashCode，且加入后不要修改参与哈希的字段。

## 4. Map：键值映射

```java
Map<String, Integer> scores = new HashMap<>();
scores.put("小明", 80);
scores.put("小红", 90);

Integer score = scores.get("小明");
Integer missing = scores.get("不存在"); // null
```

常用：

```java
scores.containsKey("小明");
scores.remove("小明");

for (Map.Entry<String, Integer> entry : scores.entrySet()) {
    System.out.println(entry.getKey() + "=" + entry.getValue());
}
```

`get` 返回 null 可能表示键不存在，也可能值本来就是 null。需要区分时使用 containsKey，或限制值不能为 null。

`computeIfAbsent`、`merge` 可简化统计：

```java
Map<String, Integer> counts = new HashMap<>();
for (String word : words) {
    counts.merge(word, 1, Integer::sum);
}
```

## 5. HashMap 与 TreeMap

HashMap 通过哈希定位桶，平均查找接近常数时间；冲突过多或实现退化时性能会变化。不同 Java 版本的内部优化细节不应逐行当成永久事实。

TreeMap 按比较键排序，操作通常为对数复杂度，支持范围查询。需要有序键时选 TreeMap，不需要顺序时通常 HashMap。

不要在未同步的情况下让多个线程同时修改普通 HashMap；并发章节会使用 ConcurrentHashMap。

## 6. 排序与不可变集合

```java
List<Integer> values = new ArrayList<>(List.of(3, 1, 2));
values.sort(Integer::compareTo);

List<String> fixed = List.of("A", "B");
// fixed.add("C"); // 不支持修改
```

`List.of` 返回不可变集合，不允许增删，也不允许 null 元素。需要修改时使用可修改实现，不可变不等于内部对象也不可变。

## 7. 安全删除元素

增强 for 中直接调用集合 remove 可能导致 ConcurrentModificationException：

```java
for (Iterator<Integer> it = values.iterator(); it.hasNext(); ) {
    Integer value = it.next();
    if (value < 0) {
        it.remove();
    }
}
```

使用迭代器自己的 remove，或使用 `removeIf`：

```java
values.removeIf(value -> value < 0);
```

不要删除后仍继续使用可能失效的旧迭代器。

## 8. 动手任务：课程选课系统

1. 使用 Map<课程ID, 课程> 保存课程。
2. 每门课程用 Set 保存学生 ID，防止重复选课。
3. 容量满时拒绝加入，退选不存在时明确提示。
4. 使用 TreeMap 输出按课程 ID 排序结果。
5. 使用 merge 统计每类课程数量。
6. 使用 removeIf 清理无效课程，避免遍历中直接修改。
7. 测试重复选课、容量边界、退选不存在、哈希键相等和排序输出。

## 本章掌握检查

- 我知道 Map 不属于 Collection，但都是集合框架的重要部分。
- 我能根据顺序、唯一性和键值关系选择实现。
- 我不会默认 LinkedList 比 ArrayList 更适合所有插入。
- 我理解 HashSet/HashMap 对 equals/hashCode 的契约。
- 我能安全删除元素，并区分不可变集合与线程安全。

## 下一章预告

下一章学习泛型和类型擦除，重点掌握泛型方法、`? extends`、`? super` 和 PECS 原则。
