import { Router, Request, Response } from 'express';
import { ScriptRepository } from '../../db/ScriptRepository';
import { ScriptStyle, TrickType } from '../../types';

/**
 * Script 查询 API 路由
 * 
 * 提供以下端点：
 * - GET /api/scripts - 查询剧本列表（支持 scriptStyle/trickType 过滤）
 * - GET /api/scripts/:scriptId - 获取剧本详情（含完整 FinalOutput）
 */

const router = Router();

// 初始化 ScriptRepository（实际应通过依赖注入）
const scriptRepository = new ScriptRepository();

// ============================================================================
// GET /api/scripts - 查询剧本列表
// ============================================================================

router.get('/', async (req: Request, res: Response): Promise<void> => {
  try {
    const { scriptStyle, trickType, createdAfter, createdBefore } = req.query;

    // 构建过滤条件
    const filter: {
      scriptStyle?: ScriptStyle;
      trickType?: TrickType;
      createdAfter?: string;
      createdBefore?: string;
    } = {};

    if (scriptStyle) {
      // 验证 scriptStyle
      const validStyles = Object.values(ScriptStyle);
      if (!validStyles.includes(scriptStyle as ScriptStyle)) {
        res.status(400).json({
          error: `Invalid scriptStyle: must be one of ${validStyles.join(', ')}`,
          code: 'INVALID_SCRIPT_STYLE',
        });
        return;
      }
      filter.scriptStyle = scriptStyle as ScriptStyle;
    }

    if (trickType) {
      // 验证 trickType
      const validTricks: TrickType[] = [
        'Locked_Room',
        'Alibi_Trick',
        'Poison',
        'Disguise',
        'Psychological_Trick',
        'Mechanical_Trick',
        'Clock_Trick',
        'Double_Trick',
      ];
      if (!validTricks.includes(trickType as TrickType)) {
        res.status(400).json({
          error: `Invalid trickType: must be one of ${validTricks.join(', ')}`,
          code: 'INVALID_TRICK_TYPE',
        });
        return;
      }
      filter.trickType = trickType as TrickType;
    }

    if (createdAfter) {
      filter.createdAfter = createdAfter as string;
    }

    if (createdBefore) {
      filter.createdBefore = createdBefore as string;
    }

    const scripts = await scriptRepository.findByFilter(filter);

    // 返回列表时不包含完整 FinalOutput，仅返回摘要信息
    const scriptSummaries = scripts.map((script) => ({
      scriptId: script.scriptId,
      scriptStyle: script.scriptStyle,
      trickType: script.trickType,
      diversitySeed: script.diversitySeed,
      createdAt: script.createdAt,
      // 摘要信息
      characterCount: script.finalOutput.characters.length,
      worldviewEra: script.finalOutput.worldview.era,
      worldviewLocation: script.finalOutput.worldview.location,
    }));

    res.json({
      total: scriptSummaries.length,
      scripts: scriptSummaries,
    });
  } catch (error) {
    console.error('Error fetching scripts:', error);
    res.status(500).json({
      error: error instanceof Error ? error.message : 'Unknown error',
      code: 'FETCH_ERROR',
    });
  }
});

// ============================================================================
// GET /api/scripts/:scriptId - 获取剧本详情
// ============================================================================

router.get('/:scriptId', async (req: Request, res: Response): Promise<void> => {
  try {
    const { scriptId } = req.params;

    const script = await scriptRepository.findById(scriptId);

    if (!script) {
      res.status(404).json({
        error: 'Script not found',
        code: 'SCRIPT_NOT_FOUND',
      });
      return;
    }

    // 返回完整的 ScriptRecord，包含 FinalOutput
    res.json(script);
  } catch (error) {
    console.error('Error fetching script:', error);
    res.status(500).json({
      error: error instanceof Error ? error.message : 'Unknown error',
      code: 'FETCH_ERROR',
    });
  }
});

export { router as scriptsRouter };
