# 继承、虚函数与多态

继承允许一个类型复用并扩展另一个类型；运行时多态则让同一接口根据对象的实际类型执行不同实现。它们很有用，但不是所有“两个类有点关系”都应该用继承。

## 本章目标

1. 使用公有继承表达合理的“是一个”关系。
2. 理解基类引用调用虚函数时的动态分派。
3. 使用 `override` 让编译器检查重写。
4. 理解虚析构函数和对象切片。
5. 能判断继承与组合哪个更合适。

## 1. 公有继承表达“是一个”

```cpp
class Animal {
public:
    virtual ~Animal() = default;
    virtual void speak() const {
        std::cout << "...\n";
    }
};

class Dog : public Animal {
public:
    void speak() const override {
        std::cout << "汪\n";
    }
};
```

`Dog` 公有继承 `Animal`，意味着在设计上 `Dog` 是一种 `Animal`。如果关系其实是“有一个”或“由它实现”，优先考虑组合，而不是继承。

派生类构造时会先构造基类部分，销毁时顺序相反。

## 2. 运行时多态

```cpp
void makeSound(const Animal& animal) {
    animal.speak();
}

Dog dog;
makeSound(dog);  // 输出“汪”
```

虽然接口参数是 `const Animal&`，但 `speak` 是虚函数，实际调用由对象的动态类型决定。

多态通常通过基类引用或指针使用。值传递可能切掉派生部分，见后文。

### `virtual` 与 `override`

- 基类用 `virtual` 声明允许动态分派的接口。
- 派生类用 `override` 明确表示“我要重写基类虚函数”。

```cpp
void speak() const override;
```

若参数、`const` 或返回类型不符合重写规则，`override` 会让编译器报错，而不是悄悄变成一个无关的新函数。写重写函数时应始终加上它。

## 3. 抽象基类：只定义能力接口

```cpp
class Shape {
public:
    virtual ~Shape() = default;
    virtual double area() const = 0;
};

class Rectangle : public Shape {
public:
    Rectangle(double width, double height)
        : width_{width}, height_{height} {}

    double area() const override {
        return width_ * height_;
    }

private:
    double width_;
    double height_;
};
```

`= 0` 使 `area` 成为纯虚函数，含纯虚函数的类不能直接被实例化。它适合表达“所有形状都必须能计算面积”，而不提供牵强的默认形状。

## 4. 为什么多态基类需要虚析构

如果通过基类指针删除派生对象，而基类析构不是虚函数，可能只销毁基类部分，造成资源泄漏和未定义行为。

```cpp
class Base {
public:
    virtual ~Base() = default;
};
```

只要类被设计为多态基类，通常就应提供公开的虚析构函数。即使当前类没有资源，也为正确的继承使用方式建立规则。

## 5. 对象切片

```cpp
void printArea(Shape shape);  // 不推荐：按值接收基类
```

对于非抽象基类，把派生对象按值赋给基类会只保留基类部分，派生数据和行为被“切掉”。抽象基类甚至不能按这种方式实例化。

多态接口应使用：

```cpp
void printArea(const Shape& shape);
```

如果对象需要动态所有权，再由智能指针表达，而不是随手使用裸 `new`。

## 6. 继承不是默认答案

### 适合继承

- 类型之间确实存在稳定的“是一个”关系。
- 调用者需要透过同一接口处理不同实现。
- 派生类不会破坏基类接口的语义。

### 优先考虑组合

```cpp
class Report {
private:
    std::string content_;  // Report 使用 string，而不是继承 string
};
```

不要为了让 `Report` 获得字符串函数而继承 `std::string`。复用实现不等于公有继承。

继承层级越深，构造、析构和重写规则越难追踪。大多数实用程序只需要浅而清晰的层级。

## 7. 动手任务：形状面积计算器

基于 `Shape` 完成：

1. `Rectangle` 和 `Circle` 两个派生类。
2. 基类包含纯虚 `area()` 和虚析构函数。
3. 派生类全部使用 `override`。
4. 入门版先创建局部 `Rectangle` 和 `Circle`，再用 `const Shape* shapes[]{&rectangle, &circle};` 保存观察者指针，不需要使用 `new`。
5. 遍历指针数组并调用 `area()`，观察同一个接口如何执行不同实现。

验收时至少计算一个矩形和一个圆，并说明为什么这里按指针调用不会切片，以及为什么按值保存为 `Shape` 不合适。学完智能指针后，再考虑如何管理需要动态创建的形状。

## 本章检查清单

- 我只在合理的“是一个”关系中使用公有继承。
- 我给重写函数添加 `override`。
- 我的多态基类有虚析构函数。
- 我通过基类引用或合适的智能指针使用运行时多态。
- 我知道组合往往比继承更适合复用实现。

## 下一章预告

下一章学习运算符重载和异常处理：让自定义类型拥有自然操作，同时在无法继续正常执行时，用异常沿调用链报告错误。
