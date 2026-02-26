import express, { Express, Request, Response, NextFunction } from 'express';
import cors from 'cors';
import { DatabaseConnection } from '../db/Database';

/**
 * Express 应用入口
 * 
 * 提供 RESTful API 服务，包含：
 * - JSON body parser
 * - CORS 支持
 * - 统一错误处理
 * - 健康检查端点
 */

const app: Express = express();
const PORT = process.env.PORT || 3000;

// ============================================================================
// 中间件配置
// ============================================================================

// JSON body parser
app.use(express.json({ limit: '10mb' }));

// CORS 配置
app.use(cors({
  origin: process.env.CORS_ORIGIN || '*',
  methods: ['GET', 'POST', 'PUT', 'DELETE'],
  allowedHeaders: ['Content-Type', 'Authorization'],
}));

// 请求日志中间件
app.use((req: Request, res: Response, next: NextFunction) => {
  const start = Date.now();
  res.on('finish', () => {
    const duration = Date.now() - start;
    console.log(`${req.method} ${req.path} ${res.statusCode} ${duration}ms`);
  });
  next();
});

// ============================================================================
// 路由注册（延迟加载）
// ============================================================================

// 健康检查端点
app.get('/health', (_req: Request, res: Response) => {
  res.json({
    status: 'ok',
    timestamp: new Date().toISOString(),
    uptime: process.uptime(),
  });
});

// API 路由 - 延迟导入以确保数据库已初始化
let routesInitialized = false;

const initializeRoutes = async () => {
  if (routesInitialized) return;
  
  const { pipelineRouter } = await import('./routes/pipeline');
  const { charactersRouter } = await import('./routes/characters');
  const { scriptsRouter } = await import('./routes/scripts');
  
  app.use('/api/pipeline', pipelineRouter);
  app.use('/api/characters', charactersRouter);
  app.use('/api/scripts', scriptsRouter);
  
  // 404 处理 - 必须在路由注册之后
  app.use((req: Request, res: Response) => {
    res.status(404).json({
      error: 'Not Found',
      code: 'NOT_FOUND',
      path: req.path,
    });
  });
  
  routesInitialized = true;
};

// ============================================================================
// 统一错误处理中间件
// ============================================================================

interface ErrorResponse {
  error: string;
  code: string;
  details?: unknown;
}

app.use((err: Error, _req: Request, res: Response, _next: NextFunction) => {
  console.error('Error:', err);

  // 默认错误响应
  const response: ErrorResponse = {
    error: err.message || 'Internal Server Error',
    code: 'INTERNAL_ERROR',
  };

  // 根据错误类型设置状态码和错误码
  let statusCode = 500;

  if (err.name === 'ValidationError') {
    statusCode = 400;
    response.code = 'VALIDATION_ERROR';
  } else if (err.name === 'NotFoundError') {
    statusCode = 404;
    response.code = 'NOT_FOUND';
  } else if (err.message.includes('Schema validation failed')) {
    statusCode = 400;
    response.code = 'SCHEMA_VALIDATION_ERROR';
  }

  // 开发环境下返回详细错误信息
  if (process.env.NODE_ENV === 'development') {
    response.details = {
      stack: err.stack,
      name: err.name,
    };
  }

  res.status(statusCode).json(response);
});

// ============================================================================
// 启动服务器
// ============================================================================

async function startServer() {
  try {
    // 初始化数据库连接
    console.log('Initializing database connections...');
    await DatabaseConnection.initFromEnv();
    console.log('Database connections initialized');

    // 初始化路由
    console.log('Initializing routes...');
    await initializeRoutes();
    console.log('Routes initialized');

    // 启动服务器
    if (process.env.NODE_ENV !== 'test') {
      app.listen(PORT, () => {
        console.log(`Server is running on port ${PORT}`);
        console.log(`Health check: http://localhost:${PORT}/health`);
      });
    }
  } catch (error) {
    console.error('Failed to start server:', error);
    process.exit(1);
  }
}

// 启动服务器
if (process.env.NODE_ENV !== 'test') {
  startServer();
}

export { app };
