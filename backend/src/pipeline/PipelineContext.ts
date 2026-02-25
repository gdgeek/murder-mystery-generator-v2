import {
  ScriptStyle,
  Stage1Output,
  Stage2Output,
  Stage3Output,
  PipelineMetadata,
  ReviewRecord,
} from '../types';

/**
 * PipelineContext - 管线执行上下文
 * 
 * 在整个管线生命周期内传递，包含各 Stage 的中间输出、已启用的插件列表、
 * 运行时配置（如 Script_Style、Diversity_Seed）、管线执行元数据和审阅历史等信息。
 * 
 * Pipeline_Engine 维护此上下文，Stage 和 Plugin 可读取或修改上下文信息。
 */
export interface PipelineContext {
  /**
   * 叙事风格 - 影响 Stage 3 生成的文档文字表达风格
   * 
   * 从 PlayerInput 或 Stage 1 的 Worldview 中读取，
   * 可通过风格注入插件在 Stage 2 → Stage 3 之间修改。
   */
  scriptStyle: ScriptStyle;

  /**
   * 多样性种子 - 引导 LLM 在角色、世界观、诡计等维度产生差异化输出
   */
  diversitySeed: string;

  /**
   * Stage 1 输出 - 背景内容生成结果（角色、世界观、核心诡计）
   */
  stage1Output?: Stage1Output;

  /**
   * Stage 2 输出 - 游戏框架生成结果（Game_Structure）
   */
  stage2Output?: Stage2Output;

  /**
   * Stage 3 输出 - 剧本物料生成结果（DM 手册、玩家手册、线索卡）
   */
  stage3Output?: Stage3Output;

  /**
   * 已启用的插件 ID 列表
   * 
   * Pipeline_Engine 在执行时按此列表过滤已注册的插件，
   * 仅调用 enabled=true 的插件。
   */
  enabledPlugins: string[];

  /**
   * 运行时配置 - 存储任意键值对，供 Stage 和 Plugin 使用
   * 
   * 例如：
   * - 重试次数配置
   * - 温度参数
   * - 自定义 Prompt 片段
   */
  runtimeConfig: Record<string, unknown>;

  /**
   * 管线执行元数据 - 包含启动时间、各 Stage 执行耗时、诡计类型等
   */
  metadata: PipelineMetadata;

  /**
   * 审阅历史 - 记录每个 Review_Gate 的审阅决策
   * 
   * 每次 Approve 或 Override 决策通过后，记录一条 ReviewRecord。
   * Reject 决策不计入，因为 Reject 后 Stage 重新执行。
   * 
   * 用于追踪人工干预历史和验证审阅历史完整性属性。
   */
  reviewHistory: ReviewRecord[];
}

/**
 * 创建初始 PipelineContext
 * 
 * @param scriptStyle - 叙事风格
 * @param diversitySeed - 多样性种子
 * @param enabledPlugins - 已启用的插件 ID 列表
 * @param runtimeConfig - 运行时配置
 * @returns PipelineContext - 初始化的管线上下文
 */
export function createPipelineContext(
  scriptStyle: ScriptStyle,
  diversitySeed: string,
  enabledPlugins: string[] = [],
  runtimeConfig: Record<string, unknown> = {}
): PipelineContext {
  return {
    scriptStyle,
    diversitySeed,
    enabledPlugins,
    runtimeConfig,
    metadata: {
      startedAt: new Date().toISOString(),
      stageTimings: {},
      trickType: 'Locked_Room', // 临时占位，Stage 1 执行后更新
      scriptStyle,
      diversitySeed,
    },
    reviewHistory: [],
  };
}
