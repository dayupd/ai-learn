# 文件 IO、NIO、JSON 与可恢复保存

程序需要持久化配置和业务数据。Java 的 `java.nio.file` 提供 Path 与 Files，配合 UTF-8、缓冲和临时文件，可以写出比简单 FileReader 更可靠的文件处理。

## 本章目标

1. 使用 Path、Files 和明确 UTF-8 读写文件。
2. 使用缓冲流逐行处理大文件。
3. 使用 Jackson 将 Java record 与 JSON 互相转换。
4. 使用临时文件替换和格式校验保护数据。
5. 处理路径、权限、编码、重复记录和不可信输入。

## 1. Path 与 Files

```java
Path dataDirectory = Path.of("data");
Path file = dataDirectory.resolve("expenses.json");

Files.createDirectories(dataDirectory);
System.out.println(Files.exists(file));
System.out.println(file.getFileName());
```

Path 的 resolve 用于组合路径，不手工拼接斜杠。相对路径以进程当前工作目录为基准，不一定等于 JAR 所在目录。

需要相对应用固定目录时，使用配置明确数据目录，不依赖 IDE 与终端偶然一致。

## 2. UTF-8 文本读写

```java
String content = Files.readString(file, StandardCharsets.UTF_8);
Files.writeString(
    file,
    content,
    StandardCharsets.UTF_8,
    StandardOpenOption.CREATE,
    StandardOpenOption.TRUNCATE_EXISTING
);
```

始终指定编码，避免 Windows 与 Linux 默认编码不同。`TRUNCATE_EXISTING` 表示覆盖，若只想追加使用 APPEND。

读整个文件适合小配置；大文件应逐行流式处理：

```java
try (BufferedReader reader = Files.newBufferedReader(
        file, StandardCharsets.UTF_8)) {
    String line;
    while ((line = reader.readLine()) != null) {
        process(line);
    }
}
```

`while` 赋值和判断需要括号。文件不存在和权限不足会抛 IOException，由调用者处理。

## 3. Jackson 映射 JSON

添加与项目构建匹配的 Jackson Databind 依赖后：

```java
record ExpenseJson(
    long id,
    String category,
    long amountCents,
    String note
) {}

ObjectMapper mapper = new ObjectMapper();
String json = mapper.writeValueAsString(
    new ExpenseJson(1, "餐饮", 1250, "午餐")
);
ExpenseJson restored = mapper.readValue(json, ExpenseJson.class);
```

record 提供清晰字段结构。金额使用整数分，日期需要显式格式和 JavaTimeModule（按 Jackson 版本配置）。

不要直接用 Object 或 Map 承载所有核心业务而不校验；反序列化后还要检查 ID、分类和金额范围。

## 4. JSON 文件格式与版本

推荐：

```json
{
  "version": 1,
  "records": [
    {"id": 1, "category": "餐饮", "amount_cents": 1250, "note": "午餐"}
  ]
}
```

Java 字段与 JSON 命名可通过 Jackson 配置或注解明确。字段名变更会影响兼容，必须有版本策略。

加载失败不能把文件静默当成空账本，否则下一次保存会覆盖旧数据。区分首次文件不存在与文件损坏。

## 5. 可恢复保存

```java
Path temporary = file.resolveSibling(file.getFileName() + ".tmp");

String json = mapper.writerWithDefaultPrettyPrinter()
    .writeValueAsString(document);
Files.writeString(temporary, json, StandardCharsets.UTF_8);

try {
    Files.move(
        temporary,
        file,
        StandardCopyOption.REPLACE_EXISTING,
        StandardCopyOption.ATOMIC_MOVE
    );
} catch (AtomicMoveNotSupportedException error) {
    Files.move(temporary, file, StandardCopyOption.REPLACE_EXISTING);
}
```

原子替换是否支持由文件系统决定，因此提供回退。临时文件与正式文件应在同一目录，减少跨文件系统移动。

这不是完整备份系统，重要数据仍需备份、权限和并发写保护。

## 6. 路径与不可信输入

不要用用户输入直接拼接任意文件路径：

```java
Path userPath = dataDirectory.resolve(userInput).normalize();
if (!userPath.startsWith(dataDirectory.normalize())) {
    throw new SecurityException("路径超出允许目录");
}
```

还需考虑绝对路径、符号链接和真实路径。文件下载和上传限制扩展名、大小、内容类型与存储权限。

JSON 解析只处理数据，不执行其中文本；多态反序列化和默认 typing 等能力不应为不可信输入任意开启。

## 7. 综合实践：可保存的记账本

实现：

1. 使用 record 表示 Expense，金额使用 long 分。
2. 使用 List<Expense> 和 Map 分类统计。
3. 新增、列表、按分类筛选、按稳定 ID 删除。
4. 使用 Jackson 保存带 version 的 JSON 文档。
5. 启动时加载，文件不存在从空列表开始，损坏则停止并提示。
6. 使用临时文件保存，正式文件失败不被半份内容覆盖。
7. 使用 JUnit 风格思路测试金额、空列表、删除不存在、中文和损坏文件。
8. 提供命令行菜单，业务与 IO 分离，非法菜单不会崩溃。

## 本章掌握检查

- 我使用 Path/Files 和明确 UTF-8，不依赖平台默认编码。
- 我能对大文件逐行处理，并用 try-with-resources。
- 我使用 Jackson 映射明确模型，并校验反序列化数据。
- 我区分文件不存在与损坏，保存使用临时替换。
- 我限制不可信路径、文件大小和 JSON 行为，不静默覆盖损坏数据。

## 下一章预告

核心类库完成后，下一章进入工程化：Maven 生命周期、依赖、Git、多模块和项目结构。
