import type { Pool, RowDataPacket } from 'mysql2/promise';
import { DatabaseConnection } from './Database';
import type { ScriptRecord, ScriptStyle, TrickType } from '../types/index';

/**
 * 剧本筛选条件
 */
export interface ScriptFilter {
  scriptStyle?: ScriptStyle;
  trickType?: TrickType;
  createdAfter?: string;   // ISO 8601 格式
  createdBefore?: string;  // ISO 8601 格式
}

/**
 * 剧本数据库仓库
 * 提供剧本的增删改查接口
 * 支持 Redis 缓存层
 */
export class ScriptRepository {
  private pool: Pool;
  private cachePrefix = 'script:';
  private cacheTTL = 3600; // 1 hour

  constructor(pool?: Pool) {
    this.pool = pool || DatabaseConnection.getMySQLPool();
  }

  /**
   * 从缓存获取剧本
   */
  private async getFromCache(scriptId: string): Promise<ScriptRecord | null> {
    if (!DatabaseConnection.isRedisAvailable()) {
      return null;
    }

    try {
      const redis = DatabaseConnection.getRedisClient();
      const cached = await redis.get(`${this.cachePrefix}${scriptId}`);
      if (cached) {
        return JSON.parse(cached);
      }
    } catch (error) {
      console.warn('Redis get error:', error);
    }

    return null;
  }

  /**
   * 将剧本存入缓存
   */
  private async setCache(script: ScriptRecord): Promise<void> {
    if (!DatabaseConnection.isRedisAvailable()) {
      return;
    }

    try {
      const redis = DatabaseConnection.getRedisClient();
      await redis.setEx(
        `${this.cachePrefix}${script.scriptId}`,
        this.cacheTTL,
        JSON.stringify(script)
      );
    } catch (error) {
      console.warn('Redis set error:', error);
    }
  }

  /**
   * 从缓存删除剧本
   */
  private async deleteFromCache(scriptId: string): Promise<void> {
    if (!DatabaseConnection.isRedisAvailable()) {
      return;
    }

    try {
      const redis = DatabaseConnection.getRedisClient();
      await redis.del(`${this.cachePrefix}${scriptId}`);
    } catch (error) {
      console.warn('Redis delete error:', error);
    }
  }

  /**
   * 保存剧本
   */
  async save(script: ScriptRecord): Promise<void> {
    const query = `
      INSERT INTO scripts (
        script_id, final_output, script_style, trick_type, diversity_seed, created_at
      ) VALUES (?, ?, ?, ?, ?, ?)
      ON DUPLICATE KEY UPDATE
        final_output = VALUES(final_output),
        script_style = VALUES(script_style),
        trick_type = VALUES(trick_type),
        diversity_seed = VALUES(diversity_seed)
    `;

    // 转换 ISO 8601 日期为 MySQL DATETIME 格式
    const createdAt = new Date(script.createdAt).toISOString().slice(0, 19).replace('T', ' ');

    await this.pool.execute(query, [
      script.scriptId,
      JSON.stringify(script.finalOutput),
      script.scriptStyle,
      script.trickType,
      script.diversitySeed,
      createdAt,
    ]);

    // 更新缓存
    await this.setCache(script);
  }

  /**
   * 根据 ID 查询剧本
   */
  async findById(scriptId: string): Promise<ScriptRecord | null> {
    // 先尝试从缓存获取
    const cached = await this.getFromCache(scriptId);
    if (cached) {
      return cached;
    }

    // 从数据库查询
    const query = `
      SELECT script_id, final_output, script_style, trick_type, diversity_seed, created_at
      FROM scripts
      WHERE script_id = ?
    `;

    const [rows] = await this.pool.execute<RowDataPacket[]>(query, [scriptId]);

    if (rows.length === 0) {
      return null;
    }

    const row = rows[0];
    const script: ScriptRecord = {
      scriptId: row.script_id,
      finalOutput: typeof row.final_output === 'string' ? JSON.parse(row.final_output) : row.final_output,
      scriptStyle: row.script_style,
      trickType: row.trick_type,
      diversitySeed: row.diversity_seed,
      createdAt: row.created_at,
    };

    // 存入缓存
    await this.setCache(script);

    return script;
  }

  /**
   * 根据筛选条件查询剧本列表
   */
  async findByFilter(filter: ScriptFilter): Promise<ScriptRecord[]> {
    const conditions: string[] = [];
    const params: any[] = [];

    if (filter.scriptStyle) {
      conditions.push('script_style = ?');
      params.push(filter.scriptStyle);
    }

    if (filter.trickType) {
      conditions.push('trick_type = ?');
      params.push(filter.trickType);
    }

    if (filter.createdAfter) {
      conditions.push('created_at >= ?');
      params.push(filter.createdAfter);
    }

    if (filter.createdBefore) {
      conditions.push('created_at <= ?');
      params.push(filter.createdBefore);
    }

    const whereClause = conditions.length > 0 ? `WHERE ${conditions.join(' AND ')}` : '';
    const query = `
      SELECT script_id, final_output, script_style, trick_type, diversity_seed, created_at
      FROM scripts
      ${whereClause}
      ORDER BY created_at DESC
    `;

    const [rows] = await this.pool.execute<RowDataPacket[]>(query, params);

    return rows.map(row => ({
      scriptId: row.script_id,
      finalOutput: typeof row.final_output === 'string' ? JSON.parse(row.final_output) : row.final_output,
      scriptStyle: row.script_style,
      trickType: row.trick_type,
      diversitySeed: row.diversity_seed,
      createdAt: row.created_at,
    }));
  }

  /**
   * 删除剧本（级联删除关联的角色经历记录）
   */
  async delete(scriptId: string): Promise<void> {
    await this.pool.execute('DELETE FROM scripts WHERE script_id = ?', [scriptId]);
    
    // 从缓存删除
    await this.deleteFromCache(scriptId);
  }

  /**
   * 获取所有剧本数量
   */
  async count(): Promise<number> {
    const query = 'SELECT COUNT(*) as count FROM scripts';
    const [rows] = await this.pool.execute<RowDataPacket[]>(query);
    return rows[0].count;
  }

  /**
   * 获取按风格分组的剧本数量统计
   */
  async countByStyle(): Promise<Record<string, number>> {
    const query = `
      SELECT script_style, COUNT(*) as count
      FROM scripts
      GROUP BY script_style
    `;

    const [rows] = await this.pool.execute<RowDataPacket[]>(query);
    const result: Record<string, number> = {};

    for (const row of rows) {
      result[row.script_style] = row.count;
    }

    return result;
  }

  /**
   * 获取按诡计类型分组的剧本数量统计
   */
  async countByTrickType(): Promise<Record<string, number>> {
    const query = `
      SELECT trick_type, COUNT(*) as count
      FROM scripts
      GROUP BY trick_type
    `;

    const [rows] = await this.pool.execute<RowDataPacket[]>(query);
    const result: Record<string, number> = {};

    for (const row of rows) {
      result[row.trick_type] = row.count;
    }

    return result;
  }
}

