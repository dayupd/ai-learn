# Maven、Git 与多模块项目

工程化让项目从“我电脑能跑”变成“别人和 CI 也能重复构建”。Maven 管依赖和构建生命周期，Git 管修改历史，两者都不能靠 IDE 缓存替代。

## 本章目标

1. 创建标准 Maven 项目并理解 POM。
2. 使用依赖范围、生命周期、插件和 Maven Wrapper。
3. 排查依赖冲突与本地缓存问题。
4. 组织多模块项目和 Git 提交。
5. 建立干净环境构建与 `.gitignore`。

## 1. 标准目录

```text
project/
├── pom.xml
├── src/
│   ├── main/
│   │   ├── java/
│   │   └── resources/
│   └── test/
│       ├── java/
│       └── resources/
└── .gitignore
```

生产代码和测试代码分离，资源文件不混进 Java 包。包名使用组织与项目命名，例如 `com.example.orders`。

## 2. POM 基本结构

```xml
<project xmlns="http://maven.apache.org/POM/4.0.0"
         xmlns:xsi="http://www.w3.org/2001/XMLSchema-instance"
         xsi:schemaLocation="http://maven.apache.org/POM/4.0.0 https://maven.apache.org/xsd/maven-4.0.0.xsd">
    <modelVersion>4.0.0</modelVersion>
    <groupId>com.example</groupId>
    <artifactId>order-service</artifactId>
    <version>1.0.0</version>

    <properties>
        <maven.compiler.release>21</maven.compiler.release>
        <project.build.sourceEncoding>UTF-8</project.build.sourceEncoding>
    </properties>
</project>
```

`groupId` 表示组织，`artifactId` 表示模块，`version` 表示版本。编译 release 固定为 21，避免使用本机新 API 却无法在目标 JDK 运行。

## 3. 依赖与范围

```xml
<dependency>
    <groupId>org.junit.jupiter</groupId>
    <artifactId>junit-jupiter</artifactId>
    <version>5.11.0</version>
    <scope>test</scope>
</dependency>
```

常见 scope：

- compile：编译、运行默认使用。
- runtime：主要运行时需要。
- provided：容器或 JDK 提供。
- test：仅测试。
- optional：不强制传递给使用方，谨慎使用。

版本示例不是要求固定到旧版，项目应使用兼容且受控版本。不要添加不知道用途的依赖。

## 4. Maven 生命周期

```bash
mvn clean test
mvn package
mvn verify
```

主要顺序：validate → compile → test → package → verify → install → deploy。

`clean` 删除 target；`test` 执行测试；`package` 生成 JAR；`install` 安装到本地仓库；`deploy` 发布到远端仓库。

不要每次失败都先 `clean`，先读错误。但验证发布包时，应至少进行一次干净构建。

## 5. Wrapper 与依赖排查

Maven Wrapper：

```bash
mvn wrapper:wrapper
./mvnw test
```

Windows 使用 `mvnw.cmd`。Wrapper 让团队与 CI 使用一致 Maven 版本，相关文件应提交。

依赖冲突：

```bash
mvn dependency:tree
```

检查重复版本、传递依赖和 scope。不要盲目 exclusion 所有冲突，先确认哪一版本兼容、哪个模块引入。

删除本地仓库缓存是最后手段，不是常规排错。

## 6. 多模块项目

```text
order-platform/
├── pom.xml               # parent，统一插件和依赖管理
├── order-domain/
├── order-application/
├── order-infrastructure/
└── order-api/
```

父 POM 用 `<modules>` 聚合，dependencyManagement 只统一版本，不会自动引入依赖。

模块依赖保持方向：API → application → domain，infrastructure 实现 domain 接口。不要所有模块互相依赖，否则只是拆目录的单体。

小项目不必过早多模块，先用清晰包结构。

## 7. Git 与构建产物

`.gitignore`：

```gitignore
target/
.idea/
*.iml
.env
*.log
```

不提交 target、IDE 个人配置、真实密钥和本地数据。提交 POM、Wrapper、源码、测试和必要配置模板。

提交保持小步：完成一个功能、测试通过、只包含相关改动。Git 历史不是远端备份，需要安全远端或组织仓库。

## 8. 动手任务：构建标准订单模块

1. 创建 Maven 项目，设置 Java 21 和 UTF-8。
2. 添加 JUnit 5 测试依赖和 Surefire 插件。
3. 使用 Maven Wrapper 执行 clean verify。
4. 查看 dependency:tree，解释每个直接依赖用途。
5. 按 domain/application/infrastructure/api 设计包或模块，不制造循环依赖。
6. 配置 .gitignore，确认 target 和 .env 未进入 Git。
7. 在新的临时目录拉取或复制源码，仅用 Wrapper 完成干净构建。

## 本章掌握检查

- 我能创建标准 Maven 项目并解释 POM 坐标。
- 我理解依赖 scope 和构建生命周期。
- 我使用 Wrapper 与 dependency:tree，不靠本机缓存碰运气。
- 我按职责组织模块，不制造循环依赖。
- 我的 Git 不包含构建产物和密钥，干净环境可构建。

## 下一章预告

下一章建立质量保障：JUnit 5、参数化、异常测试、Mock、调试、日志和测试边界。
