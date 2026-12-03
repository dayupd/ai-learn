# Spring Security：认证、授权、CSRF 与限流

认证确认用户身份，授权决定用户能对哪条资源做什么。登录接口能返回 Token 不代表安全，密码哈希、会话失效、对象权限、CSRF 和限流都要完整设计。

## 本章目标

1. 使用 Spring Security 配置认证和授权过滤链。
2. 使用成熟 PasswordEncoder，不保存明文密码。
3. 选择服务端会话或 Bearer/JWT，并理解失效差异。
4. 处理 HTTPS、Cookie、CSRF、CORS 和对象级权限。
5. 为登录和敏感接口限流，避免泄露认证信息。

## 1. SecurityFilterChain

```java
@Configuration
@EnableWebSecurity
class SecurityConfig {
    @Bean
    SecurityFilterChain securityFilterChain(HttpSecurity http) throws Exception {
        return http
            .authorizeHttpRequests(auth -> auth
                .requestMatchers("/actuator/health", "/api/auth/login").permitAll()
                .requestMatchers("/api/admin/**").hasRole("ADMIN")
                .anyRequest().authenticated()
            )
            .build();
    }
}
```

规则按顺序匹配，公开接口保持最小。Actuator 健康检查是否公开由部署环境决定，详细 env、metrics 和 heap dump 不能随意公开。

需要配合 UserDetailsService、AuthenticationProvider、会话或 Token 过滤器等实际认证机制，不是只有 authorize 规则就完成登录。

## 2. 密码哈希

```java
@Bean
PasswordEncoder passwordEncoder() {
    return PasswordEncoderFactories.createDelegatingPasswordEncoder();
}
```

委托式 PasswordEncoder 支持带算法前缀的哈希和演进。也可按 Spring Security 文档使用 Argon2 等受支持实现及依赖。

不要使用 MD5、SHA1 或一次 SHA256 直接存密码，也不要自己设计固定盐加密。

注册时只保存哈希，登录时使用 matches。密码、哈希和完整 Token 都不能进入日志、异常和 API 响应。

## 3. 会话与 Token 怎样选择

### 服务端会话

Cookie 保存随机会话 ID，服务端保存用户和过期状态。可主动退出和禁用，适合常见 Web 后台。

生产 Cookie 使用 HttpOnly、Secure、合适 SameSite 和过期时间，HTTPS 必须开启。

### Bearer/JWT

适合部分 API 与多客户端场景，但 JWT 不天然加密，也不自动支持立即吊销。必须验证签名、算法、过期、issuer、audience，并设计刷新、撤销和用户禁用。

不要因为教程常用就默认 JWT。第一套 Web 项目可先用服务端会话，理解失效和 CSRF。

## 4. CSRF 与 CORS

Cookie 自动随请求发送，修改状态的操作需要 CSRF 防护。SameSite 有帮助但不是所有场景的完整方案，按 Spring Security 配置 CookieCsrfTokenRepository、Origin 检查等。

CORS 控制浏览器跨源读取，不是认证，也不能阻止服务器到服务器请求。生产允许明确前端 Origin，不使用任意来源加凭据的宽松组合。

禁用 CSRF 只适用于真正无 Cookie 的特定 API 等明确场景，不是为了调试方便全站关闭。

## 5. 对象级与方法级权限

URL 规则 `/api/orders/**` 已认证，只说明登录，不说明能访问所有订单。

服务或数据层必须：

```java
orderRepository.findByIdAndUserId(orderId, currentUserId)
```

管理员使用 hasRole/hasAuthority，普通用户只能操作自己的资源。导出、批量、删除和审批接口都执行同样规则。

可使用 `@PreAuthorize` 表达角色和方法约束，但对象所有权仍需查询条件或领域授权服务。

## 6. 登录与接口限流

对登录、注册、找回密码、发送验证码和高成本接口限流。可结合账号、IP、设备和全局容量，真实客户端 IP 只从可信代理解析。

登录失败统一提示“用户名或密码错误”，减少账号枚举；同时记录安全审计，不记录输入密码。

其他防护：请求体大小、上传限制、超时、安全 Header、依赖更新、暴力破解锁定策略和防止账号锁定被滥用。

## 7. 动手任务：为后台 API 加安全边界

1. 配置 SecurityFilterChain，公开接口最小化。
2. 使用 DelegatingPasswordEncoder 注册和验证密码。
3. 选择服务端会话，配置过期、退出、HttpOnly/Secure/SameSite。
4. 对修改请求启用 CSRF，生产配置明确 CORS。
5. 所有订单查询按当前用户过滤，管理员使用独立权限。
6. 为登录、找回和创建订单加入限流与请求大小限制。
7. 测试未登录、他人订单、退出后复用、CSRF、过期会话和暴力尝试。
8. 检查响应与日志无密码、哈希和完整会话。

## 本章掌握检查

- 我区分认证、角色授权和对象级权限。
- 我使用成熟 PasswordEncoder，不保存明文或自制哈希。
- 我理解会话与 JWT 的失效差异，不默认使用 JWT。
- 我正确处理 HTTPS、Cookie、CSRF 和 CORS。
- 我有认证限流、安全日志和完整攻击测试。

## 下一章预告

下一章学习 Spring Boot 测试与事务：切片测试、Testcontainers、事务传播、回滚、自调用和外部副作用。
