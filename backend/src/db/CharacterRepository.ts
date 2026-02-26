import type { Pool, RowDataPacket } from 'mysql2/promise';
import { DatabaseConnection } from './Database';
import type { CharacterRecord, CharacterExperience, MBTIType } from '../types/index';

/**
 * 角色筛选条件
 */
export interface CharacterFilter {
  mbti?: MBTIType;
  zodiac?: string;
  bloodType?: 'A' | 'B' | 'AB' | 'O';
}

/**
 * 角色数据库仓库
 * 提供角色的增删改查接口，支持按属性筛选和复用已有角色
 * 支持 Redis 缓存层
 */
export class CharacterRepository {
  private pool: Pool;
  private cachePrefix = 'character:';
  private cacheTTL = 3600; // 1 hour

  constructor(pool?: Pool) {
    this.pool = pool || DatabaseConnection.getMySQLPool();
  }

  /**
   * 从缓存获取角色
   */
  private async getFromCache(characterId: string): Promise<CharacterRecord | null> {
    if (!DatabaseConnection.isRedisAvailable()) {
      return null;
    }

    try {
      const redis = DatabaseConnection.getRedisClient();
      const cached = await redis.get(`${this.cachePrefix}${characterId}`);
      if (cached) {
        return JSON.parse(cached);
      }
    } catch (error) {
      console.warn('Redis get error:', error);
    }

    return null;
  }

  /**
   * 将角色存入缓存
   */
  private async setCache(character: CharacterRecord): Promise<void> {
    if (!DatabaseConnection.isRedisAvailable()) {
      return;
    }

    try {
      const redis = DatabaseConnection.getRedisClient();
      await redis.setEx(
        `${this.cachePrefix}${character.characterId}`,
        this.cacheTTL,
        JSON.stringify(character)
      );
    } catch (error) {
      console.warn('Redis set error:', error);
    }
  }

  /**
   * 从缓存删除角色
   */
  private async deleteFromCache(characterId: string): Promise<void> {
    if (!DatabaseConnection.isRedisAvailable()) {
      return;
    }

    try {
      const redis = DatabaseConnection.getRedisClient();
      await redis.del(`${this.cachePrefix}${characterId}`);
    } catch (error) {
      console.warn('Redis delete error:', error);
    }
  }

  /**
   * 保存单个角色
   */
  async save(character: CharacterRecord): Promise<void> {
    const query = `
      INSERT INTO characters (
        character_id, name, zodiac, blood_type, personality, appearance, mbti, created_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?)
      ON DUPLICATE KEY UPDATE
        name = VALUES(name),
        zodiac = VALUES(zodiac),
        blood_type = VALUES(blood_type),
        personality = VALUES(personality),
        appearance = VALUES(appearance),
        mbti = VALUES(mbti)
    `;

    // 转换 ISO 8601 日期为 MySQL DATETIME 格式
    const createdAt = new Date(character.createdAt).toISOString().slice(0, 19).replace('T', ' ');

    await this.pool.execute(query, [
      character.characterId,
      character.name,
      character.zodiac,
      character.bloodType,
      character.personality,
      character.appearance,
      character.mbti,
      createdAt,
    ]);

    // 更新缓存
    await this.setCache(character);
  }

  /**
   * 批量保存角色
   */
  async saveMany(characters: CharacterRecord[]): Promise<void> {
    const connection = await this.pool.getConnection();
    try {
      await connection.beginTransaction();

      for (const character of characters) {
        await this.save(character);
      }

      await connection.commit();
    } catch (error) {
      await connection.rollback();
      throw error;
    } finally {
      connection.release();
    }
  }

  /**
   * 根据 ID 查询角色
   */
  async findById(characterId: string): Promise<CharacterRecord | null> {
    // 先尝试从缓存获取
    const cached = await this.getFromCache(characterId);
    if (cached) {
      return cached;
    }

    // 从数据库查询
    const query = `
      SELECT character_id, name, zodiac, blood_type, personality, appearance, mbti, created_at
      FROM characters
      WHERE character_id = ?
    `;

    const [rows] = await this.pool.execute<RowDataPacket[]>(query, [characterId]);

    if (rows.length === 0) {
      return null;
    }

    const row = rows[0];
    const character: CharacterRecord = {
      characterId: row.character_id,
      name: row.name,
      zodiac: row.zodiac,
      bloodType: row.blood_type,
      personality: row.personality,
      appearance: row.appearance,
      mbti: row.mbti,
      createdAt: row.created_at,
    };

    // 存入缓存
    await this.setCache(character);

    return character;
  }

  /**
   * 根据筛选条件查询角色列表
   */
  async findByFilter(filter: CharacterFilter): Promise<CharacterRecord[]> {
    const conditions: string[] = [];
    const params: any[] = [];

    if (filter.mbti) {
      conditions.push('mbti = ?');
      params.push(filter.mbti);
    }

    if (filter.zodiac) {
      conditions.push('zodiac = ?');
      params.push(filter.zodiac);
    }

    if (filter.bloodType) {
      conditions.push('blood_type = ?');
      params.push(filter.bloodType);
    }

    const whereClause = conditions.length > 0 ? `WHERE ${conditions.join(' AND ')}` : '';
    const query = `
      SELECT character_id, name, zodiac, blood_type, personality, appearance, mbti, created_at
      FROM characters
      ${whereClause}
      ORDER BY created_at DESC
    `;

    const [rows] = await this.pool.execute<RowDataPacket[]>(query, params);

    return rows.map(row => ({
      characterId: row.character_id,
      name: row.name,
      zodiac: row.zodiac,
      bloodType: row.blood_type,
      personality: row.personality,
      appearance: row.appearance,
      mbti: row.mbti,
      createdAt: row.created_at,
    }));
  }

  /**
   * 查询角色在各剧本中的经历
   */
  async findExperiencesByCharacterId(characterId: string): Promise<CharacterExperience[]> {
    const query = `
      SELECT experience_id, character_id, script_id, faction, 
             information_fragments, deception_strategies, created_at
      FROM character_experiences
      WHERE character_id = ?
      ORDER BY created_at DESC
    `;

    const [rows] = await this.pool.execute<RowDataPacket[]>(query, [characterId]);

    return rows.map(row => ({
      experienceId: row.experience_id,
      characterId: row.character_id,
      scriptId: row.script_id,
      faction: row.faction,
      informationFragments: row.information_fragments || undefined,
      deceptionStrategies: row.deception_strategies || undefined,
      createdAt: row.created_at,
    }));
  }

  /**
   * 查询剧本中所有角色的经历
   */
  async findExperiencesByScriptId(scriptId: string): Promise<CharacterExperience[]> {
    const query = `
      SELECT experience_id, character_id, script_id, faction, 
             information_fragments, deception_strategies, created_at
      FROM character_experiences
      WHERE script_id = ?
      ORDER BY created_at DESC
    `;

    const [rows] = await this.pool.execute<RowDataPacket[]>(query, [scriptId]);

    return rows.map(row => ({
      experienceId: row.experience_id,
      characterId: row.character_id,
      scriptId: row.script_id,
      faction: row.faction,
      informationFragments: row.information_fragments || undefined,
      deceptionStrategies: row.deception_strategies || undefined,
      createdAt: row.created_at,
    }));
  }

  /**
   * 保存单个角色经历
   */
  async saveExperience(experience: CharacterExperience): Promise<void> {
    const query = `
      INSERT INTO character_experiences (
        experience_id, character_id, script_id, faction, 
        information_fragments, deception_strategies, created_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?)
    `;

    // 转换 ISO 8601 日期为 MySQL DATETIME 格式
    const createdAt = new Date(experience.createdAt).toISOString().slice(0, 19).replace('T', ' ');

    await this.pool.execute(query, [
      experience.experienceId,
      experience.characterId,
      experience.scriptId,
      experience.faction,
      experience.informationFragments ? JSON.stringify(experience.informationFragments) : null,
      experience.deceptionStrategies ? JSON.stringify(experience.deceptionStrategies) : null,
      createdAt,
    ]);
  }

  /**
   * 批量保存角色经历
   */
  async saveExperiences(experiences: CharacterExperience[]): Promise<void> {
    const connection = await this.pool.getConnection();
    try {
      await connection.beginTransaction();

      for (const experience of experiences) {
        await this.saveExperience(experience);
      }

      await connection.commit();
    } catch (error) {
      await connection.rollback();
      throw error;
    } finally {
      connection.release();
    }
  }

  /**
   * 删除角色（级联删除关联的经历记录）
   */
  async delete(characterId: string): Promise<void> {
    await this.pool.execute('DELETE FROM characters WHERE character_id = ?', [characterId]);
    
    // 从缓存删除
    await this.deleteFromCache(characterId);
  }
}

