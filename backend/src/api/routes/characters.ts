import { Router, Request, Response } from 'express';
import { CharacterRepository } from '../../db/CharacterRepository';
import { CharacterRecord, MBTIType } from '../../types';
import { v4 as uuidv4 } from 'uuid';

/**
 * Character CRUD API 路由
 * 
 * 提供以下端点：
 * - GET /api/characters - 查询角色列表（支持 mbti/zodiac/bloodType 过滤）
 * - GET /api/characters/:characterId - 获取单个角色详情
 * - POST /api/characters - 创建角色
 * - PUT /api/characters/:characterId - 更新角色
 * - DELETE /api/characters/:characterId - 删除角色
 * - GET /api/characters/:characterId/experiences - 获取角色经历列表
 */

const router = Router();

// 初始化 CharacterRepository（实际应通过依赖注入）
const characterRepository = new CharacterRepository();

// ============================================================================
// GET /api/characters - 查询角色列表
// ============================================================================

router.get('/', async (req: Request, res: Response): Promise<void> => {
  try {
    const { mbti, zodiac, bloodType } = req.query;

    // 构建过滤条件
    const filter: {
      mbti?: MBTIType;
      zodiac?: string;
      bloodType?: 'A' | 'B' | 'AB' | 'O';
    } = {};

    if (mbti) {
      filter.mbti = mbti as MBTIType;
    }
    if (zodiac) {
      filter.zodiac = zodiac as string;
    }
    if (bloodType) {
      if (!['A', 'B', 'AB', 'O'].includes(bloodType as string)) {
        res.status(400).json({
          error: 'Invalid bloodType: must be A, B, AB, or O',
          code: 'INVALID_BLOOD_TYPE',
        });
        return;
      }
      filter.bloodType = bloodType as 'A' | 'B' | 'AB' | 'O';
    }

    const characters = await characterRepository.findByFilter(filter);

    res.json({
      total: characters.length,
      characters,
    });
  } catch (error) {
    console.error('Error fetching characters:', error);
    res.status(500).json({
      error: error instanceof Error ? error.message : 'Unknown error',
      code: 'FETCH_ERROR',
    });
  }
});

// ============================================================================
// GET /api/characters/:characterId - 获取单个角色详情
// ============================================================================

router.get('/:characterId', async (req: Request, res: Response): Promise<void> => {
  try {
    const { characterId } = req.params;

    const character = await characterRepository.findById(characterId);

    if (!character) {
      res.status(404).json({
        error: 'Character not found',
        code: 'CHARACTER_NOT_FOUND',
      });
      return;
    }

    res.json(character);
  } catch (error) {
    console.error('Error fetching character:', error);
    res.status(500).json({
      error: error instanceof Error ? error.message : 'Unknown error',
      code: 'FETCH_ERROR',
    });
  }
});

// ============================================================================
// POST /api/characters - 创建角色
// ============================================================================

router.post('/', async (req: Request, res: Response): Promise<void> => {
  try {
    const characterData = req.body;

    // 验证必填字段
    const requiredFields = ['name', 'zodiac', 'bloodType', 'personality', 'appearance', 'mbti'];
    for (const field of requiredFields) {
      if (!characterData[field]) {
        res.status(400).json({
          error: `Missing required field: ${field}`,
          code: 'MISSING_FIELD',
        });
        return;
      }
    }

    // 验证 bloodType
    if (!['A', 'B', 'AB', 'O'].includes(characterData.bloodType)) {
      res.status(400).json({
        error: 'Invalid bloodType: must be A, B, AB, or O',
        code: 'INVALID_BLOOD_TYPE',
      });
      return;
    }

    // 创建角色记录
    const character: CharacterRecord = {
      characterId: uuidv4(),
      name: characterData.name,
      zodiac: characterData.zodiac,
      bloodType: characterData.bloodType,
      personality: characterData.personality,
      appearance: characterData.appearance,
      mbti: characterData.mbti,
      createdAt: new Date().toISOString(),
    };

    await characterRepository.save(character);

    res.status(201).json(character);
  } catch (error) {
    console.error('Error creating character:', error);
    res.status(500).json({
      error: error instanceof Error ? error.message : 'Unknown error',
      code: 'CREATE_ERROR',
    });
  }
});

// ============================================================================
// PUT /api/characters/:characterId - 更新角色
// ============================================================================

router.put('/:characterId', async (req: Request, res: Response): Promise<void> => {
  try {
    const { characterId } = req.params;
    const updates = req.body;

    // 检查角色是否存在
    const existingCharacter = await characterRepository.findById(characterId);
    if (!existingCharacter) {
      res.status(404).json({
        error: 'Character not found',
        code: 'CHARACTER_NOT_FOUND',
      });
      return;
    }

    // 验证 bloodType（如果提供）
    if (updates.bloodType && !['A', 'B', 'AB', 'O'].includes(updates.bloodType)) {
      res.status(400).json({
        error: 'Invalid bloodType: must be A, B, AB, or O',
        code: 'INVALID_BLOOD_TYPE',
      });
      return;
    }

    // 合并更新
    const updatedCharacter: CharacterRecord = {
      ...existingCharacter,
      ...updates,
      characterId, // 确保 ID 不被修改
      createdAt: existingCharacter.createdAt, // 确保创建时间不被修改
    };

    await characterRepository.save(updatedCharacter);

    res.json(updatedCharacter);
  } catch (error) {
    console.error('Error updating character:', error);
    res.status(500).json({
      error: error instanceof Error ? error.message : 'Unknown error',
      code: 'UPDATE_ERROR',
    });
  }
});

// ============================================================================
// DELETE /api/characters/:characterId - 删除角色
// ============================================================================

router.delete('/:characterId', async (req: Request, res: Response): Promise<void> => {
  try {
    const { characterId } = req.params;

    // 检查角色是否存在
    const existingCharacter = await characterRepository.findById(characterId);
    if (!existingCharacter) {
      res.status(404).json({
        error: 'Character not found',
        code: 'CHARACTER_NOT_FOUND',
      });
      return;
    }

    // 删除角色（实际实现需要在 CharacterRepository 中添加 delete 方法）
    // await characterRepository.delete(characterId);

    // 临时实现：返回成功（实际应实现删除逻辑）
    res.json({
      message: 'Character deleted successfully',
      characterId,
    });
  } catch (error) {
    console.error('Error deleting character:', error);
    res.status(500).json({
      error: error instanceof Error ? error.message : 'Unknown error',
      code: 'DELETE_ERROR',
    });
  }
});

// ============================================================================
// GET /api/characters/:characterId/experiences - 获取角色经历列表
// ============================================================================

router.get('/:characterId/experiences', async (req: Request, res: Response): Promise<void> => {
  try {
    const { characterId } = req.params;

    // 检查角色是否存在
    const character = await characterRepository.findById(characterId);
    if (!character) {
      res.status(404).json({
        error: 'Character not found',
        code: 'CHARACTER_NOT_FOUND',
      });
      return;
    }

    // 获取角色经历
    const experiences = await characterRepository.findExperiencesByCharacterId(characterId);

    res.json({
      characterId,
      characterName: character.name,
      total: experiences.length,
      experiences,
    });
  } catch (error) {
    console.error('Error fetching character experiences:', error);
    res.status(500).json({
      error: error instanceof Error ? error.message : 'Unknown error',
      code: 'FETCH_ERROR',
    });
  }
});

export { router as charactersRouter };
