import { JSONSchemaType } from 'ajv';
import { PipelineContext } from './PipelineContext';
import { GameplayModeConfig, Stage2Input, Stage2Output } from '../types';

/**
 * Stage_Interface - 标准化接口契约
 * 
 * 所有 Pipeline_Stage 实现必须遵循此接口，定义输入/输出 JSON Schema 和执行方法签名。
 * Pipeline_Engine 通过此接口与每个 Stage 交互，不依赖任何具体 Stage 实现的内部细节。
 * 
 * @template TInput - Stage 输入数据类型
 * @template TOutput - Stage 输出数据类型
 */
export interface StageInterface<TInput, TOutput> {
  /**
   * 输入 JSON Schema - 定义此 Stage 期望的输入数据结构
   */
  readonly inputSchema: JSONSchemaType<TInput> | object;

  /**
   * 输出 JSON Schema - 定义此 Stage 产生的输出数据结构
   */
  readonly outputSchema: JSONSchemaType<TOutput> | object;

  /**
   * 执行 Stage 生成逻辑
   * 
   * @param input - 输入数据（来自上一 Stage 或 PlayerInput）
   * @param context - 管线执行上下文，包含运行时配置和中间输出
   * @returns Promise<TOutput> - Stage 输出数据
   * @throws Error - 当生成失败时抛出错误
   */
  execute(input: TInput, context: PipelineContext): Promise<TOutput>;
}

/**
 * GameplayStageInterface - Stage 2 专用接口
 * 
 * Stage 2 是整个管线架构中最核心的可替换模块。
 * 不同的 Stage 2 实现代表不同的游戏玩法（GameplayMode），
 * 每种玩法有不同的人数限制和游戏机制。
 * 
 * 此接口扩展自 StageInterface，额外要求暴露 gameplayConfig 属性，
 * 使 Pipeline_Engine 能够验证玩家人数等约束。
 */
export interface GameplayStageInterface extends StageInterface<Stage2Input, Stage2Output> {
  /**
   * 玩法配置 - 包含 GameplayMode、人数限制、玩法描述等
   * 
   * Pipeline_Engine 在注册 Stage 2 时读取此配置，
   * 并在管线启动时验证实际玩家人数是否在 minPlayers/maxPlayers 范围内。
   */
  readonly gameplayConfig: GameplayModeConfig;
}
