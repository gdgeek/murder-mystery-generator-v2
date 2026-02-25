import { GameplayMode } from '../../types';
import { GameplayStageInterface } from '../../pipeline/StageInterface';
import { Stage2FactionBattle } from './Stage2FactionBattle';
import { GenerationFramework } from '../../framework/GenerationFramework';

/**
 * Stage2Factory - 根据 GameplayMode 选择对应的 Stage 2 实现
 * 
 * Stage 2 是整个管线架构中最核心的可替换模块。
 * 不同的 GameplayMode 代表不同的游戏玩法（阵营博弈、机制玩法、竞速答题、探索等）。
 * 当前默认且唯一实现为 FACTION_BATTLE（阵营博弈）。
 */
export class Stage2Factory {
  /**
   * 根据 GameplayMode 创建对应的 Stage 2 实现
   * 
   * @param gameplayMode - 玩法模式
   * @param generationFramework - 生成框架实例
   * @returns GameplayStageInterface - Stage 2 实现
   * @throws Error - 当 gameplayMode 不支持时抛出错误
   */
  static create(
    gameplayMode: GameplayMode,
    generationFramework: GenerationFramework
  ): GameplayStageInterface {
    switch (gameplayMode) {
      case GameplayMode.FACTION_BATTLE:
        return new Stage2FactionBattle(generationFramework);

      // 未来扩展：其他玩法模式
      // case GameplayMode.MECHANISM:
      //   return new Stage2Mechanism(generationFramework);
      // case GameplayMode.QUIZ_RACE:
      //   return new Stage2QuizRace(generationFramework);
      // case GameplayMode.EXPLORATION:
      //   return new Stage2Exploration(generationFramework);

      default:
        throw new Error(
          `Unsupported gameplay mode: ${gameplayMode}. Currently only FACTION_BATTLE is implemented.`
        );
    }
  }

  /**
   * 获取所有支持的 GameplayMode 列表
   * 
   * @returns GameplayMode[] - 支持的玩法模式列表
   */
  static getSupportedModes(): GameplayMode[] {
    return [GameplayMode.FACTION_BATTLE];
  }
}
