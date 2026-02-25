import Ajv from 'ajv';
import { StageInterface, GameplayStageInterface } from './StageInterface';
import { PluginInterface } from './PluginInterface';
import { PipelineContext, createPipelineContext } from './PipelineContext';
import {
  PlayerInput,
  Stage1Output,
  Stage2Input,
  Stage2Output,
  Stage3Input,
  Stage3Output,
  FinalOutput,
  ReviewGateMode,
  ReviewDecision,
  ReviewRecord,
  ScriptStyle,
  GameplayMode,
  CharacterRecord,
  ScriptRecord,
  CharacterExperience,
} from '../types';
import { CharacterRepository } from '../db/CharacterRepository';
import { ScriptRepository } from '../db/ScriptRepository';
import { v4 as uuidv4 } from 'uuid';
import * as fs from 'fs';
import * as path from 'path';

// Load final output schema
const finalOutputSchemaPath = path.join(__dirname, '../schemas/final-output.schema.json');
const finalOutputSchema = JSON.parse(fs.readFileSync(finalOutputSchemaPath, 'utf-8'));

/**
 * PipelineEngine - 管线引擎
 * 
 * 负责编排 Pipeline_Stage 的执行顺序、并行逻辑，以及在 Stage 之间调度 Pipeline_Plugin。
 * 遵循 Unix 分离原则：Pipeline_Engine 负责管线编排（机制），
 * 每个 Pipeline_Stage 负责具体生成逻辑（策略），两者通过 Stage_Interface 解耦。
 * 
 * 执行流程：
 * Stage 1 → Plugin Slot 1 → Review Gate 1 → Stage 2 → Plugin Slot 2 → Review Gate 2 → Stage 3 → Review Gate 3 → FinalOutput
 */
export class PipelineEngine {
  private stages: Map<number, StageInterface<unknown, unknown>> = new Map();
  private plugins: Map<number, PluginInterface<unknown>[]> = new Map();
  private reviewGateModes: Map<number, ReviewGateMode> = new Map();
  private ajv: Ajv;
  private characterRepository?: CharacterRepository;
  private scriptRepository?: ScriptRepository;

  constructor(characterRepository?: CharacterRepository, scriptRepository?: ScriptRepository) {
    this.ajv = new Ajv({ strict: false });
    this.characterRepository = characterRepository;
    this.scriptRepository = scriptRepository;
    // 初始化插件槽位
    this.plugins.set(1, []); // Stage 1 → Stage 2 之间
    this.plugins.set(2, []); // Stage 2 → Stage 3 之间
    // 初始化 Review Gate 模式（默认 manual）
    this.reviewGateModes.set(1, 'manual');
    this.reviewGateModes.set(2, 'manual');
    this.reviewGateModes.set(3, 'manual');
  }

  /**
   * 注册 Stage 实现
   * 
   * @param slot - Stage 槽位（1、2、3）
   * @param stage - Stage 实现（slot 2 必须为 GameplayStageInterface）
   * @throws Error - 当 Schema 验证失败时抛出错误
   */
  registerStage(slot: 1 | 3, stage: StageInterface<unknown, unknown>): void;
  registerStage(slot: 2, stage: GameplayStageInterface): void;
  registerStage(slot: 1 | 2 | 3, stage: StageInterface<unknown, unknown> | GameplayStageInterface): void {
    // 验证 Schema 定义
    if (!stage.inputSchema || !stage.outputSchema) {
      throw new Error(`Stage ${slot} must define inputSchema and outputSchema`);
    }

    // 验证 Schema 可编译
    try {
      this.ajv.compile(stage.inputSchema);
      this.ajv.compile(stage.outputSchema);
    } catch (error) {
      throw new Error(`Stage ${slot} Schema validation failed: ${error}`);
    }

    // Stage 2 额外验证 gameplayConfig
    if (slot === 2) {
      const gameplayStage = stage as GameplayStageInterface;
      if (!gameplayStage.gameplayConfig) {
        throw new Error('Stage 2 must implement GameplayStageInterface and expose gameplayConfig');
      }
    }

    this.stages.set(slot, stage);
  }

  /**
   * 注册插件
   * 
   * @param afterStage - 插件插入位置（1: Stage 1 → Stage 2 之间，2: Stage 2 → Stage 3 之间）
   * @param plugin - 插件实现
   */
  registerPlugin(afterStage: 1 | 2, plugin: PluginInterface<unknown>): void {
    const plugins = this.plugins.get(afterStage) || [];
    plugins.push(plugin);
    this.plugins.set(afterStage, plugins);
  }

  /**
   * 启用插件
   * 
   * @param pluginId - 插件 ID
   */
  enablePlugin(pluginId: string): void {
    for (const plugins of this.plugins.values()) {
      const plugin = plugins.find(p => p.id === pluginId);
      if (plugin) {
        plugin.enabled = true;
        return;
      }
    }
    throw new Error(`Plugin ${pluginId} not found`);
  }

  /**
   * 禁用插件
   * 
   * @param pluginId - 插件 ID
   */
  disablePlugin(pluginId: string): void {
    for (const plugins of this.plugins.values()) {
      const plugin = plugins.find(p => p.id === pluginId);
      if (plugin) {
        plugin.enabled = false;
        return;
      }
    }
    throw new Error(`Plugin ${pluginId} not found`);
  }

  /**
   * 配置 Review Gate
   * 
   * @param afterStage - Review Gate 位置（1、2、3）
   * @param mode - 审阅模式（manual: 手动审阅，auto-approve: 自动通过）
   */
  configureReviewGate(afterStage: 1 | 2 | 3, mode: ReviewGateMode): void {
    this.reviewGateModes.set(afterStage, mode);
  }

  /**
   * 运行管线
   * 
   * @param input - 玩家需求输入
   * @returns Promise<FinalOutput> - 最终输出
   * @throws Error - 当任何 Stage 或 Plugin 执行失败时抛出错误
   */
  async run(input: PlayerInput): Promise<FinalOutput> {
    // 验证所有 Stage 已注册
    if (!this.stages.has(1) || !this.stages.has(2) || !this.stages.has(3)) {
      throw new Error('All three stages must be registered before running pipeline');
    }

    // 初始化上下文
    const scriptStyle = input.scriptStyle || ScriptStyle.DETECTIVE;
    const diversitySeed = input.diversitySeed || Math.random().toString(36).substring(7);
    const enabledPluginIds = (input.pluginConfig || [])
      .filter(p => p.enabled)
      .map(p => p.pluginId);
    
    const context = createPipelineContext(scriptStyle, diversitySeed, enabledPluginIds);

    // 执行 Stage 1
    const stage1StartTime = Date.now();
    const stage1 = this.stages.get(1)!;
    let stage1Output = await stage1.execute(input, context) as Stage1Output;
    context.stage1Output = stage1Output;
    context.metadata.stageTimings['stage1'] = Date.now() - stage1StartTime;
    context.metadata.trickType = stage1Output.coreTrick.trickType;

    // 执行 Plugin Slot 1
    stage1Output = await this.executePlugins(1, stage1Output, context) as Stage1Output;
    context.stage1Output = stage1Output;

    // Review Gate 1
    stage1Output = await this.executeReviewGate(1, stage1Output, context, stage1.outputSchema) as Stage1Output;
    context.stage1Output = stage1Output;

    // 持久化角色到数据库（Review Gate 1 通过后）
    await this.persistCharacters(stage1Output.characters);

    // 执行 Stage 2
    const stage2StartTime = Date.now();
    const stage2 = this.stages.get(2)! as GameplayStageInterface;
    const gameplayMode = input.gameplayMode || GameplayMode.FACTION_BATTLE;
    
    // 验证玩家人数（基于 Stage 2 的 gameplayConfig）
    const playerCount = stage1Output.characters.length;
    const { minPlayers, maxPlayers } = stage2.gameplayConfig;
    if (playerCount < minPlayers || playerCount > maxPlayers) {
      throw new Error(
        `Player count ${playerCount} is out of range for ${gameplayMode} mode (${minPlayers}-${maxPlayers})`
      );
    }

    const stage2Input: Stage2Input = { ...stage1Output, gameplayMode };
    let stage2Output = await stage2.execute(stage2Input, context) as Stage2Output;
    context.stage2Output = stage2Output;
    context.metadata.stageTimings['stage2'] = Date.now() - stage2StartTime;

    // 执行 Plugin Slot 2
    stage2Output = await this.executePlugins(2, stage2Output, context) as Stage2Output;
    context.stage2Output = stage2Output;

    // Review Gate 2
    stage2Output = await this.executeReviewGate(2, stage2Output, context, stage2.outputSchema) as Stage2Output;
    context.stage2Output = stage2Output;

    // 执行 Stage 3
    const stage3StartTime = Date.now();
    const stage3 = this.stages.get(3)!;
    const stage3Input: Stage3Input = {
      stage1: stage1Output,
      stage2: stage2Output,
    };
    let stage3Output = await stage3.execute(stage3Input, context) as Stage3Output;
    context.stage3Output = stage3Output;
    context.metadata.stageTimings['stage3'] = Date.now() - stage3StartTime;

    // Review Gate 3
    stage3Output = await this.executeReviewGate(3, stage3Output, context, stage3.outputSchema) as Stage3Output;
    context.stage3Output = stage3Output;

    // 聚合最终输出
    const finalOutput: FinalOutput = {
      characters: stage1Output.characters,
      worldview: stage1Output.worldview,
      coreTrick: stage1Output.coreTrick,
      gameStructure: stage2Output.gameStructure,
      dmManual: stage3Output.dmManual,
      playerManuals: stage3Output.playerManuals,
      clueCards: stage3Output.clueCards,
      metadata: context.metadata,
    };

    // 验证最终输出符合 final-output.schema.json
    this.validateFinalOutput(finalOutput);

    // 持久化剧本和角色经历到数据库（Review Gate 3 通过后）
    await this.persistScriptAndExperiences(finalOutput, stage1Output);

    return finalOutput;
  }

  /**
   * 执行插件槽位中的所有已启用插件
   * 
   * @param afterStage - 插件槽位（1 或 2）
   * @param data - 输入数据
   * @param context - 管线上下文
   * @returns Promise<unknown> - 处理后的数据
   * @throws Error - 当任何插件执行失败时抛出错误
   */
  private async executePlugins(
    afterStage: 1 | 2,
    data: unknown,
    context: PipelineContext
  ): Promise<unknown> {
    const plugins = this.plugins.get(afterStage) || [];
    const enabledPlugins = plugins.filter(p => p.enabled && context.enabledPlugins.includes(p.id));

    let result = data;
    for (const plugin of enabledPlugins) {
      try {
        result = await plugin.process(result, context);
      } catch (error) {
        throw new Error(`Plugin ${plugin.id} failed: ${error}`);
      }
    }

    return result;
  }

  /**
   * 执行 Review Gate
   * 
   * 根据配置的模式（manual/auto-approve）暂停或自动通过。
   * 在实际应用中，manual 模式需要外部系统（如 API）提供 ReviewDecision。
   * 
   * 此实现为同步版本，假设 ReviewDecision 已通过某种机制提供。
   * 实际部署时，可改为异步等待用户决策（如通过事件队列或回调）。
   * 
   * @param afterStage - Review Gate 位置（1、2、3）
   * @param stageOutput - Stage 输出数据
   * @param context - 管线上下文
   * @param outputSchema - Stage 输出 Schema（用于 Override 验证）
   * @returns Promise<unknown> - 审阅后的最终输出
   */
  private async executeReviewGate(
    afterStage: 1 | 2 | 3,
    stageOutput: unknown,
    context: PipelineContext,
    outputSchema: unknown
  ): Promise<unknown> {
    const mode = this.reviewGateModes.get(afterStage) || 'manual';

    if (mode === 'auto-approve') {
      // 自动通过，记录审阅历史
      const record: ReviewRecord = {
        afterStage,
        decidedAt: new Date().toISOString(),
        decision: 'Approve',
      };
      context.reviewHistory.push(record);
      return stageOutput;
    }

    // Manual 模式：在实际应用中，此处应暂停并等待外部决策
    // 当前实现为简化版本，假设自动 Approve
    // TODO: 实现异步等待机制（如事件队列、Promise 回调等）
    const decision: ReviewDecision = { type: 'Approve' };

    return this.processReviewDecision(afterStage, stageOutput, decision, context, outputSchema);
  }

  /**
   * 处理 Review Decision
   * 
   * @param afterStage - Review Gate 位置
   * @param stageOutput - Stage 输出数据
   * @param decision - 审阅决策
   * @param context - 管线上下文
   * @param outputSchema - Stage 输出 Schema
   * @returns Promise<unknown> - 处理后的输出
   * @throws Error - 当 Override Schema 验证失败或 Reject 时抛出错误
   */
  async processReviewDecision(
    afterStage: 1 | 2 | 3,
    stageOutput: unknown,
    decision: ReviewDecision,
    context: PipelineContext,
    outputSchema: unknown
  ): Promise<unknown> {
    switch (decision.type) {
      case 'Approve': {
        // 记录审阅历史
        const record: ReviewRecord = {
          afterStage,
          decidedAt: new Date().toISOString(),
          decision: 'Approve',
        };
        context.reviewHistory.push(record);
        return stageOutput;
      }

      case 'Reject': {
        // Reject 不记录到 reviewHistory（因为 Stage 会重新执行）
        // 在实际应用中，应将 rejectionFeedback 注入 Prompt 上下文并重新执行 Stage
        // 当前简化实现：抛出错误，由调用方处理重试逻辑
        throw new Error(
          `Stage ${afterStage} rejected: ${decision.rejectionFeedback || 'No feedback provided'}`
        );
      }

      case 'Override': {
        if (!decision.overridePayload) {
          throw new Error('Override decision must provide overridePayload');
        }

        // 合并 overridePayload 到 stageOutput
        const mergedOutput = this.mergeOverridePayload(stageOutput, decision.overridePayload);

        // 验证合并后的输出符合 Schema
        const validate = this.ajv.compile(outputSchema as object);
        if (!validate(mergedOutput)) {
          throw new Error(
            `Override validation failed: ${JSON.stringify(validate.errors)}`
          );
        }

        // 记录审阅历史
        const record: ReviewRecord = {
          afterStage,
          decidedAt: new Date().toISOString(),
          decision: 'Override',
          overridePayload: decision.overridePayload,
        };
        context.reviewHistory.push(record);

        return mergedOutput;
      }

      default:
        throw new Error(`Unknown review decision type: ${(decision as any).type}`);
    }
  }

  /**
   * 合并 Override Payload 到 Stage 输出
   * 
   * 字段级替换：overridePayload 中的字段覆盖 stageOutput 中的对应字段。
   * 
   * @param stageOutput - Stage 输出数据
   * @param overridePayload - 覆盖内容
   * @returns unknown - 合并后的输出
   */
  private mergeOverridePayload(stageOutput: unknown, overridePayload: Record<string, unknown>): unknown {
    if (typeof stageOutput !== 'object' || stageOutput === null) {
      throw new Error('Stage output must be an object for Override operation');
    }

    return {
      ...(stageOutput as Record<string, unknown>),
      ...overridePayload,
    };
  }

  /**
   * 验证最终输出符合 final-output.schema.json
   * 
   * @param finalOutput - 最终输出
   * @throws Error - 当验证失败时抛出包含具体错误信息的错误
   */
  private validateFinalOutput(finalOutput: FinalOutput): void {
    const validate = this.ajv.compile(finalOutputSchema);
    
    if (!validate(finalOutput)) {
      const errors = validate.errors || [];
      const errorMessages = errors.map(err => {
        const path = err.instancePath || 'root';
        const message = err.message || 'validation failed';
        return `${path}: ${message}`;
      }).join('; ');
      
      throw new Error(
        `FinalOutput validation failed against final-output.schema.json: ${errorMessages}`
      );
    }
  }

  /**
   * 持久化角色到数据库
   * 
   * Review Gate 1 通过后调用，将生成的角色保存到数据库。
   * 如果没有提供 CharacterRepository，则跳过持久化。
   * 
   * @param characters - 角色列表
   */
  private async persistCharacters(characters: any[]): Promise<void> {
    if (!this.characterRepository) {
      console.warn('CharacterRepository not provided, skipping character persistence');
      return;
    }

    const characterRecords: CharacterRecord[] = characters.map((char) => ({
      characterId: char.id,
      name: char.name,
      zodiac: char.zodiac,
      bloodType: char.bloodType,
      personality: char.personality,
      appearance: char.appearance,
      mbti: char.mbti,
      createdAt: new Date().toISOString(),
    }));

    await this.characterRepository.saveMany(characterRecords);
  }

  /**
   * 持久化剧本和角色经历到数据库
   * 
   * Review Gate 3 通过后调用，将完整的 FinalOutput 保存为 ScriptRecord，
   * 并为每个角色创建 CharacterExperience 记录。
   * 
   * @param finalOutput - 最终输出
   * @param stage1Output - Stage 1 输出（包含 murdererIndex）
   */
  private async persistScriptAndExperiences(
    finalOutput: FinalOutput,
    stage1Output: Stage1Output
  ): Promise<void> {
    if (!this.scriptRepository || !this.characterRepository) {
      console.warn('ScriptRepository or CharacterRepository not provided, skipping script persistence');
      return;
    }

    // 生成剧本 ID
    const scriptId = uuidv4();

    // 创建 ScriptRecord
    const scriptRecord: ScriptRecord = {
      scriptId,
      finalOutput,
      scriptStyle: finalOutput.metadata.scriptStyle,
      trickType: finalOutput.metadata.trickType,
      diversitySeed: finalOutput.metadata.diversitySeed,
      createdAt: new Date().toISOString(),
    };

    // 保存剧本
    await this.scriptRepository.save(scriptRecord);

    // 为每个角色创建 CharacterExperience 记录
    const experiences: CharacterExperience[] = finalOutput.characters.map((character, index) => {
      const playerManual = finalOutput.playerManuals[index];
      const isMurderer = index === stage1Output.murdererIndex;

      return {
        experienceId: uuidv4(),
        characterId: character.id,
        scriptId,
        faction: isMurderer ? 'Murderer' : 'Innocent',
        informationFragments: !isMurderer ? playerManual.informationFragments : undefined,
        deceptionStrategies: isMurderer ? playerManual.deceptionStrategies : undefined,
        createdAt: new Date().toISOString(),
      };
    });

    // 批量保存角色经历
    await this.characterRepository.saveExperiences(experiences);
  }
}
