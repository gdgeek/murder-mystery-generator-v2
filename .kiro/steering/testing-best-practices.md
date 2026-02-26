---
inclusion: auto
---

# 测试最佳实践

## Vitest 测试命令

### 问题
Vitest 默认运行在 watch 模式，会持续监听文件变化，不会自动退出。在 CI 环境或 Docker 容器中执行时需要手动输入 `q` 退出。

### 解决方案
在 `package.json` 中添加 `test:run` 脚本，使用 `--run` 参数让测试运行一次后自动退出：

```json
{
  "scripts": {
    "test": "vitest",           // 开发模式：watch 模式
    "test:run": "vitest --run", // CI/一次性运行：运行后退出
    "test:ui": "vitest --ui",   // UI 模式
    "test:e2e": "tsx test-e2e.ts"
  }
}
```

### 使用场景
- **开发环境**：使用 `npm test` 进入 watch 模式，自动重新运行测试
- **CI/CD 环境**：使用 `npm run test:run` 运行一次后退出
- **Docker 容器**：使用 `docker compose exec backend npm run test:run`

## API 路由注册顺序

### 问题
Express 中间件和路由的注册顺序很重要。如果 404 处理器在路由注册之前，所有路由都会返回 404。

### 解决方案
确保 404 处理器在所有路由注册之后：

```typescript
// ✅ 正确：先注册路由
app.use('/api/pipeline', pipelineRouter);
app.use('/api/characters', charactersRouter);
app.use('/api/scripts', scriptsRouter);

// 然后注册 404 处理器
app.use((req, res) => {
  res.status(404).json({ error: 'Not Found' });
});

// ❌ 错误：404 处理器在路由之前
app.use((req, res) => {
  res.status(404).json({ error: 'Not Found' });
});
app.use('/api/characters', charactersRouter); // 永远不会被执行
```

### 延迟路由注册
如果需要在数据库初始化后再注册路由，将 404 处理器也放在路由注册函数内：

```typescript
const initializeRoutes = async () => {
  // 注册业务路由
  app.use('/api/pipeline', pipelineRouter);
  app.use('/api/characters', charactersRouter);
  
  // 404 处理器必须在最后
  app.use((req, res) => {
    res.status(404).json({ error: 'Not Found' });
  });
};
```

## 测试 API 端点

### 基本测试流程
1. 确认服务运行：`curl http://localhost:3000/health`
2. 测试 GET 端点：`curl http://localhost:3000/api/characters`
3. 测试 POST 端点：`curl -X POST -H "Content-Type: application/json" -d '{}' http://localhost:3000/api/characters`
4. 测试带参数的 GET：`curl http://localhost:3000/api/characters/:id`

### Docker 环境测试
在 Docker Compose 环境中，确保：
- 服务已启动：`docker compose ps`
- 端口已映射：检查 `docker-compose.yml` 中的 `ports` 配置
- 从宿主机访问：使用 `localhost:3000`
- 从容器内访问：使用服务名（如 `backend:3000`）
