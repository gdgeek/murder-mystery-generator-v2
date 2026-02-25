import { Router, Request, Response } from 'express';
import { v4 as uuidv4 } from 'uuid';
import {
  PlayerInput,
  FinalOutput,
  ReviewDecision,
  Stage1Output,
  Stage2Output,
  Stage3Output,
} from '../../types';

/**
 * Pipeline 执行 API 路由
 * 
 * 提供以下端点：
 * - POST /api/pipeline/run - 启动管线执行，返回 runId
 * - GET /api/pipeline/:runId/status - 查询管线运行状态及当前阶段
 * - GET /api/pipeline/:runId/output - 获取管线最终输出（FinalOutput）
 * - POST /api/pipeline/:runId/review/:stage - 提交 Review Gate 决策
 */

const router = Router();

// ============================================================================
// 管线运行状态存储（内存存储，生产环境应使用 Redis）
// ============================================================================

interface PipelineRun {
  runId: string;
  status: 'pending' | 'stage1' | 'stage2' | 'stage3' | 'completed' | 'failed' | 'review_gate_1' | 'review_gate_2' | 'review_gate_3';
  currentStage?: number;
  input: PlayerInput;
  output?: FinalOutput;
  stage1Output?: Stage1Output;
  stage2Output?: Stage2Output;
  stage3Output?: Stage3Output;
  error?: string;
  createdAt: string;
  updatedAt: string;
  reviewDecisions?: Map<number, ReviewDecision>;
}

// 内存存储（生产环境应使用 Redis）
const pipelineRuns = new Map<string, PipelineRun>();

// ============================================================================
// POST /api/pipeline/run - 启动管线执行
// ============================================================================

router.post('/run', async (req: Request, res: Response): Promise<void> => {
  try {
    const input: PlayerInput = req.body;

    // 验证输入
    if (!input || typeof input !== 'object') {
      res.status(400).json({
        error: 'Invalid input: PlayerInput object required',
        code: 'INVALID_INPUT',
      });
      return;
    }

    // 生成 runId
    const runId = uuidv4();

    // 创建管线运行记录
    const run: PipelineRun = {
      runId,
      status: 'pending',
      input,
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
      reviewDecisions: new Map(),
    };

    pipelineRuns.set(runId, run);

    // 异步执行管线（不阻塞响应）
    executePipelineAsync(runId).catch((error) => {
      console.error(`Pipeline ${runId} failed:`, error);
      const run = pipelineRuns.get(runId);
      if (run) {
        run.status = 'failed';
        run.error = error.message;
        run.updatedAt = new Date().toISOString();
      }
    });

    // 立即返回 runId
    res.status(202).json({
      runId,
      status: 'pending',
      message: 'Pipeline execution started',
    });
  } catch (error) {
    console.error('Error starting pipeline:', error);
    res.status(500).json({
      error: error instanceof Error ? error.message : 'Unknown error',
      code: 'PIPELINE_START_ERROR',
    });
  }
});

// ============================================================================
// GET /api/pipeline/:runId/status - 查询管线运行状态
// ============================================================================

router.get('/:runId/status', (req: Request, res: Response): void => {
  const { runId } = req.params;

  const run = pipelineRuns.get(runId);
  if (!run) {
    res.status(404).json({
      error: 'Pipeline run not found',
      code: 'RUN_NOT_FOUND',
    });
    return;
  }

  res.json({
    runId: run.runId,
    status: run.status,
    currentStage: run.currentStage,
    createdAt: run.createdAt,
    updatedAt: run.updatedAt,
    error: run.error,
  });
});

// ============================================================================
// GET /api/pipeline/:runId/output - 获取管线最终输出
// ============================================================================

router.get('/:runId/output', (req: Request, res: Response): void => {
  const { runId } = req.params;

  const run = pipelineRuns.get(runId);
  if (!run) {
    res.status(404).json({
      error: 'Pipeline run not found',
      code: 'RUN_NOT_FOUND',
    });
    return;
  }

  if (run.status !== 'completed') {
    res.status(400).json({
      error: 'Pipeline execution not completed',
      code: 'NOT_COMPLETED',
      currentStatus: run.status,
    });
    return;
  }

  if (!run.output) {
    res.status(500).json({
      error: 'Output not available',
      code: 'OUTPUT_NOT_AVAILABLE',
    });
    return;
  }

  res.json(run.output);
});

// ============================================================================
// POST /api/pipeline/:runId/review/:stage - 提交 Review Gate 决策
// ============================================================================

router.post('/:runId/review/:stage', async (req: Request, res: Response): Promise<void> => {
  const { runId, stage } = req.params;
  const decision: ReviewDecision = req.body;

  // 验证 stage 参数
  const stageNum = parseInt(stage, 10);
  if (![1, 2, 3].includes(stageNum)) {
    res.status(400).json({
      error: 'Invalid stage: must be 1, 2, or 3',
      code: 'INVALID_STAGE',
    });
    return;
  }

  // 验证 decision
  if (!decision || !decision.type) {
    res.status(400).json({
      error: 'Invalid decision: ReviewDecision object with type required',
      code: 'INVALID_DECISION',
    });
    return;
  }

  if (!['Approve', 'Reject', 'Override'].includes(decision.type)) {
    res.status(400).json({
      error: 'Invalid decision type: must be Approve, Reject, or Override',
      code: 'INVALID_DECISION_TYPE',
    });
    return;
  }

  // 查找管线运行记录
  const run = pipelineRuns.get(runId);
  if (!run) {
    res.status(404).json({
      error: 'Pipeline run not found',
      code: 'RUN_NOT_FOUND',
    });
    return;
  }

  // 验证管线状态（必须在对应的 review_gate 状态）
  const expectedStatus = `review_gate_${stageNum}` as PipelineRun['status'];
  if (run.status !== expectedStatus) {
    res.status(400).json({
      error: `Pipeline is not waiting for review at stage ${stageNum}`,
      code: 'INVALID_STATE',
      currentStatus: run.status,
    });
    return;
  }

  // 保存决策
  run.reviewDecisions!.set(stageNum, decision);
  run.updatedAt = new Date().toISOString();

  // 继续执行管线
  continueAfterReview(runId, stageNum).catch((error) => {
    console.error(`Pipeline ${runId} failed after review:`, error);
    run.status = 'failed';
    run.error = error.message;
    run.updatedAt = new Date().toISOString();
  });

  res.json({
    runId,
    stage: stageNum,
    decision: decision.type,
    message: 'Review decision accepted, pipeline continuing',
  });
});

// ============================================================================
// 辅助函数：异步执行管线
// ============================================================================

async function executePipelineAsync(runId: string): Promise<void> {
  const run = pipelineRuns.get(runId);
  if (!run) {
    throw new Error('Pipeline run not found');
  }

  try {
    // Stage 1
    run.status = 'stage1';
    run.currentStage = 1;
    run.updatedAt = new Date().toISOString();

    // 模拟 Stage 1 执行（实际应调用 PipelineEngine）
    await simulateStageExecution(1);
    
    // 模拟 Stage 1 输出
    run.stage1Output = {
      characters: [],
      worldview: { era: '', location: '', socialContext: '', scriptStyle: 'DETECTIVE' as any },
      coreTrick: { trickType: 'Locked_Room', method: '', motive: '', evidenceChain: [] },
      murdererIndex: 0,
    } as any;

    // Review Gate 1
    run.status = 'review_gate_1';
    run.updatedAt = new Date().toISOString();

    // 等待审阅决策（实际应通过事件或回调机制）
    await waitForReviewDecision(runId, 1);

    // Stage 2
    run.status = 'stage2';
    run.currentStage = 2;
    run.updatedAt = new Date().toISOString();

    await simulateStageExecution(2);
    
    run.stage2Output = {
      gameStructure: {} as any,
    };

    // Review Gate 2
    run.status = 'review_gate_2';
    run.updatedAt = new Date().toISOString();

    await waitForReviewDecision(runId, 2);

    // Stage 3
    run.status = 'stage3';
    run.currentStage = 3;
    run.updatedAt = new Date().toISOString();

    await simulateStageExecution(3);
    
    run.stage3Output = {
      dmManual: {} as any,
      playerManuals: [],
      clueCards: [],
    };

    // Review Gate 3
    run.status = 'review_gate_3';
    run.updatedAt = new Date().toISOString();

    await waitForReviewDecision(runId, 3);

    // 完成
    run.status = 'completed';
    run.output = {
      characters: run.stage1Output!.characters,
      worldview: run.stage1Output!.worldview,
      coreTrick: run.stage1Output!.coreTrick,
      gameStructure: run.stage2Output!.gameStructure,
      dmManual: run.stage3Output!.dmManual,
      playerManuals: run.stage3Output!.playerManuals,
      clueCards: run.stage3Output!.clueCards,
      metadata: {
        startedAt: run.createdAt,
        stageTimings: {},
        trickType: run.stage1Output!.coreTrick.trickType,
        scriptStyle: run.stage1Output!.worldview.scriptStyle,
        diversitySeed: run.input.diversitySeed || '',
      },
    };
    run.updatedAt = new Date().toISOString();
  } catch (error) {
    throw error;
  }
}

// ============================================================================
// 辅助函数：继续执行管线（Review 后）
// ============================================================================

async function continueAfterReview(runId: string, stage: number): Promise<void> {
  const run = pipelineRuns.get(runId);
  if (!run) {
    throw new Error('Pipeline run not found');
  }

  const decision = run.reviewDecisions!.get(stage);
  if (!decision) {
    throw new Error('Review decision not found');
  }

  // 处理决策
  if (decision.type === 'Reject') {
    // 重新执行当前 Stage
    run.status = `stage${stage}` as PipelineRun['status'];
    run.updatedAt = new Date().toISOString();
    // TODO: 实际应重新执行 Stage，并将 rejectionFeedback 注入 Prompt
    await simulateStageExecution(stage);
    run.status = `review_gate_${stage}` as PipelineRun['status'];
    run.updatedAt = new Date().toISOString();
    return;
  }

  if (decision.type === 'Override') {
    // 合并 overridePayload
    if (stage === 1 && run.stage1Output) {
      Object.assign(run.stage1Output, decision.overridePayload || {});
    } else if (stage === 2 && run.stage2Output) {
      Object.assign(run.stage2Output, decision.overridePayload || {});
    } else if (stage === 3 && run.stage3Output) {
      Object.assign(run.stage3Output, decision.overridePayload || {});
    }
  }

  // 继续下一阶段
  if (stage < 3) {
    run.status = `stage${stage + 1}` as PipelineRun['status'];
    run.currentStage = stage + 1;
    run.updatedAt = new Date().toISOString();
    // TODO: 实际应继续执行下一 Stage
  } else {
    // 完成
    run.status = 'completed';
    run.updatedAt = new Date().toISOString();
  }
}

// ============================================================================
// 辅助函数：模拟 Stage 执行
// ============================================================================

async function simulateStageExecution(_stage: number): Promise<void> {
  // 模拟异步执行（实际应调用 PipelineEngine）
  await new Promise(resolve => setTimeout(resolve, 1000));
}

// ============================================================================
// 辅助函数：等待审阅决策
// ============================================================================

async function waitForReviewDecision(runId: string, stage: number): Promise<void> {
  // 轮询等待决策（实际应使用事件机制或 Promise 回调）
  return new Promise((resolve) => {
    const checkInterval = setInterval(() => {
      const run = pipelineRuns.get(runId);
      if (run && run.reviewDecisions!.has(stage)) {
        clearInterval(checkInterval);
        resolve();
      }
    }, 100);
  });
}

export { router as pipelineRouter };
