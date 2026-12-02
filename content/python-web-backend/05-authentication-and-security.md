# 认证、授权与 Web 安全

认证回答“你是谁”，授权回答“你能对这条数据做什么”。登录成功不代表安全；密码存储、传输、Cookie、CSRF、限流和对象级权限任何一环缺失，都可能导致真实泄露。

## 本章目标

1. 使用成熟密码哈希方案，不保存明文或自制加密。
2. 区分服务端会话、Cookie 和 Bearer/JWT 的适用场景。
3. 理解 HTTPS、HttpOnly、Secure、SameSite 和 CSRF。
4. 在每个受保护资源上执行对象级授权。
5. 加入限流、通用错误、CORS 和敏感日志保护。

## 1. 密码必须哈希

密码存储使用专门密码哈希算法，例如 Argon2id；bcrypt 等也可按成熟库和安全建议配置。不要使用 MD5、SHA1 或一次 SHA256 直接哈希密码，也不要自己设计“加盐加密”。

接口层只调用经过维护的库：

```python
def register_user(email, password):
    validate_password_strength(password)
    password_hash = hash_password(password)  # 由成熟密码哈希库实现
    save_user(email=email, password_hash=password_hash)


def verify_login(email, password):
    user = find_user_by_email(email)
    return user is not None and verify_password(password, user.password_hash)
```

这里的 `hash_password`、`verify_password` 是项目安全适配函数，内部应委托成熟库，而不是自己拼接算法。

密码和密码哈希都不能进入日志、异常或 API 响应。登录失败通常统一提示“邮箱或密码错误”，避免暴露账号是否存在；注册等流程仍需结合业务处理枚举风险。

## 2. 会话与令牌怎样选择

### 服务端会话

服务端保存随机会话 ID 对应用户和过期时间，浏览器只携带 Cookie。优点是可主动失效、踢人下线、查看会话；适合常见 Web 应用。

### Bearer / JWT

客户端在 Authorization Header 携带令牌，适合部分 API 和跨客户端场景。JWT 可携带签名声明，但不等于加密，也不天然支持立即吊销。

必须验证签名、允许的算法、过期时间、签发者和受众等；不要把长期不过期令牌放在前端持久存储中。需要立即禁用用户时，设计短有效期、刷新令牌轮换或服务端撤销机制。

第一套 Web 项目不必为了流行强行 JWT，服务端会话往往更直观。

## 3. Cookie 与 CSRF

生产 Cookie 常见属性：

```text
HttpOnly; Secure; SameSite=Lax 或 Strict; Path=/; 合理过期时间
```

- HttpOnly：减少 JavaScript 读取会话的风险。
- Secure：仅 HTTPS 发送。
- SameSite：降低跨站请求携带，但不是所有场景的完整 CSRF 防护。
- 对修改状态的请求仍应验证 CSRF Token、Origin 等，特别是跨站表单和复杂部署。

本地无 HTTPS 时 Secure 无法正常使用；上线必须开启 HTTPS，不能生产长期使用明文 HTTP。

## 4. CORS 不是认证

CORS 是浏览器跨源读取控制，不会阻止服务器到服务器请求，也不能代替认证。

生产环境明确允许的前端 Origin，不使用“允许任意来源 + 任意凭据”的宽松组合。即使 CORS 配错，后端也必须独立验证会话与权限。

## 5. 对象级授权

危险代码：

```python
@app.get("/orders/{order_id}")
def get_order(order_id: int, user=Depends(get_current_user)):
    return find_order(order_id)  # 只登录，不检查订单属于谁
```

攻击者修改 ID 就可能读取别人订单，这是 IDOR / 对象级授权缺失。

应在数据库查询中加入所有者条件：

```python
statement = select(Order).where(
    Order.id == order_id,
    Order.user_id == user.id,
)
```

管理员权限使用明确角色和动作检查，不接受客户端 Body 中自报的 `role="admin"`。列表、导出、删除、批量接口都要执行同样规则。

## 6. 限流与滥用防护

至少对登录、注册、找回密码、发送验证码和高成本接口限流。可结合 IP、账号和设备维度，并考虑共享网络与代理下的真实客户端 IP 只从可信代理头获取。

其他措施：

- 请求体和上传大小限制。
- 外部请求超时。
- 密码尝试和令牌验证使用成熟恒定时间能力。
- 安全 Header，如 CSP、X-Content-Type-Options 等按应用配置。
- 依赖漏洞更新和审计。
- 日志记录认证失败和权限拒绝，但不记密码、完整令牌或隐私内容。

## 7. 动手任务：为订单 API 加完整安全边界

1. 使用成熟 Argon2id 库完成注册与密码验证。
2. 选择服务端会话，设置合理过期和退出失效。
3. 生产 Cookie 开启 HttpOnly、Secure 和合适 SameSite。
4. 对修改请求设计 CSRF 防护。
5. 所有订单查询、修改、删除都按 `user_id` 过滤。
6. 为登录和注册添加限流，错误提示不泄露账号状态。
7. 测试未登录、登录他人资源、过期会话、退出后复用、CSRF 和 CORS 非信任来源。
8. 检查日志和响应中不存在密码、哈希和完整会话令牌。

## 本章掌握检查

- 我不会保存明文密码或自制密码哈希。
- 我能解释会话与 JWT 的失效差异。
- 我理解 Cookie 属性、HTTPS、CSRF 和 CORS 的不同职责。
- 我的每个对象查询都验证所有权或角色权限。
- 我有限流、请求限制和敏感日志清理，而不是只实现登录。

## 下一章预告

下一章把输入校验、业务错误和测试串起来，用 FastAPI TestClient、测试数据库和依赖替换验证状态码、权限、事务及异常路径。
