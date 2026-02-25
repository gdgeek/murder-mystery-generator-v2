import mysql from 'mysql2/promise';
import { createClient, RedisClientType } from 'redis';

/**
 * MySQL 数据库连接配置
 */
export interface DatabaseConfig {
  host: string;
  port: number;
  user: string;
  password: string;
  database: string;
  connectionLimit?: number;
}

/**
 * Redis 缓存配置
 */
export interface RedisConfig {
  host: string;
  port: number;
  password?: string;
  db?: number;
}

/**
 * 数据库连接管理器
 * 提供 MySQL 连接池和 Redis 客户端的单例访问
 */
export class DatabaseConnection {
  private static mysqlPool: mysql.Pool | null = null;
  private static redisClient: RedisClientType | null = null;
  private static isRedisConnected = false;

  /**
   * 初始化 MySQL 连接池
   */
  static initMySQL(config: DatabaseConfig): void {
    if (this.mysqlPool) {
      return;
    }

    this.mysqlPool = mysql.createPool({
      host: config.host,
      port: config.port,
      user: config.user,
      password: config.password,
      database: config.database,
      waitForConnections: true,
      connectionLimit: config.connectionLimit || 10,
      queueLimit: 0,
      enableKeepAlive: true,
      keepAliveInitialDelay: 0,
    });
  }

  /**
   * 初始化 Redis 客户端
   */
  static async initRedis(config: RedisConfig): Promise<void> {
    if (this.redisClient && this.isRedisConnected) {
      return;
    }

    this.redisClient = createClient({
      socket: {
        host: config.host,
        port: config.port,
      },
      password: config.password,
      database: config.db || 0,
    });

    this.redisClient.on('error', (err) => {
      console.error('Redis Client Error:', err);
      this.isRedisConnected = false;
    });

    this.redisClient.on('connect', () => {
      console.log('Redis Client Connected');
      this.isRedisConnected = true;
    });

    await this.redisClient.connect();
  }

  /**
   * 获取 MySQL 连接池实例
   */
  static getMySQLPool(): mysql.Pool {
    if (!this.mysqlPool) {
      throw new Error('MySQL pool not initialized. Call initMySQL() first.');
    }
    return this.mysqlPool;
  }

  /**
   * 获取 Redis 客户端实例
   */
  static getRedisClient(): RedisClientType {
    if (!this.redisClient || !this.isRedisConnected) {
      throw new Error('Redis client not initialized or not connected. Call initRedis() first.');
    }
    return this.redisClient;
  }

  /**
   * 检查 Redis 是否可用
   */
  static isRedisAvailable(): boolean {
    return this.redisClient !== null && this.isRedisConnected;
  }

  /**
   * 关闭所有数据库连接
   */
  static async closeAll(): Promise<void> {
    const promises: Promise<any>[] = [];

    if (this.mysqlPool) {
      promises.push(this.mysqlPool.end());
      this.mysqlPool = null;
    }

    if (this.redisClient && this.isRedisConnected) {
      promises.push(this.redisClient.quit());
      this.redisClient = null;
      this.isRedisConnected = false;
    }

    await Promise.all(promises);
  }

  /**
   * 从环境变量加载配置并初始化所有连接
   */
  static async initFromEnv(): Promise<void> {
    // MySQL 配置
    const mysqlConfig: DatabaseConfig = {
      host: process.env.MYSQL_HOST || 'localhost',
      port: parseInt(process.env.MYSQL_PORT || '3306', 10),
      user: process.env.MYSQL_USER || 'root',
      password: process.env.MYSQL_PASSWORD || '',
      database: process.env.MYSQL_DATABASE || 'murder_mystery',
      connectionLimit: parseInt(process.env.MYSQL_CONNECTION_LIMIT || '10', 10),
    };

    this.initMySQL(mysqlConfig);

    // Redis 配置
    const redisConfig: RedisConfig = {
      host: process.env.REDIS_HOST || 'localhost',
      port: parseInt(process.env.REDIS_PORT || '6379', 10),
      password: process.env.REDIS_PASSWORD || undefined,
      db: parseInt(process.env.REDIS_DB || '0', 10),
    };

    try {
      await this.initRedis(redisConfig);
    } catch (error) {
      console.warn('Redis initialization failed, continuing without cache:', error);
    }
  }
}
