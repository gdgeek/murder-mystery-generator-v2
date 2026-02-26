import { StageInterface } from '../pipeline/StageInterface';
import { PipelineContext } from '../pipeline/PipelineContext';
import {
  Stage3Input,
  Stage3Output,
  DMManual,
  PlayerManual,
  ClueCard,
  BranchSummary,
  ClueDetail,
  QuestionAnswer,
  Character,
  Worldview,
  CoreTrick,
  GameStructure,
} from '../types';
import { GenerationFramework } from '../framework/GenerationFramework';
import { ScriptStyleManager } from '../styles/ScriptStyle';

/**
 * Stage 3: 剧本物料生成
 * 
 * 并行生成 DM_Manual、4份 Player_Manual 和 Clue_Card 集合。
 * 应用 ScriptStyle 风格到所有生成的文本。
 */
export class Stage3Documents implements StageInterface<Stage3Input, Stage3Output> {
  readonly inputSchema = {
    type: 'object',
    properties: {
      stage1: { type: 'object' },
      stage2: { type: 'object' },
    },
    required: ['stage1', 'stage2'],
  };

  readonly outputSchema = {
    type: 'object',
    properties: {
      dmManual: { type: 'object' },
      playerManuals: {
        type: 'array',
        minItems: 4,
        maxItems: 4,
      },
      clueCards: { type: 'array' },
    },
    required: ['dmManual', 'playerManuals', 'clueCards'],
  };

  constructor(private generationFramework: GenerationFramework) {}

  async execute(input: Stage3Input, _context: PipelineContext): Promise<Stage3Output> {
    const scriptStyle = input.stage1.worldview.scriptStyle;
    const styleInstruction = ScriptStyleManager.generateStyleInstruction(scriptStyle);

    // 并行生成所有文档
    const [dmManual, playerManuals, clueCards] = await Promise.all([
      this.generateDMManual(input, styleInstruction),
      this.generatePlayerManuals(input, styleInstruction),
      this.generateClueCards(input, styleInstruction),
    ]);

    return {
      dmManual,
      playerManuals,
      clueCards,
    };
  }

  /**
   * 生成 DM 手册
   */
  private async generateDMManual(
    input: Stage3Input,
    styleInstruction: string
  ): Promise<DMManual> {
    const { stage1, stage2 } = input;
    const { characters, worldview, coreTrick, murdererIndex } = stage1;
    const { gameStructure } = stage2;
    const murderer = characters[murdererIndex];

    // 收集所有分支摘要
    const allBranches: BranchSummary[] = [];
    for (const branch of gameStructure.act2.branches) {
      allBranches.push({
        actNumber: 2,
        branchId: branch.branchId,
        narrative: branch.narrative,
      });
    }
    for (const branch of gameStructure.act3.branches) {
      allBranches.push({
        actNumber: 3,
        branchId: branch.branchId,
        narrative: branch.narrative,
      });
    }

    // 收集所有问题答案
    const questionAnswers: QuestionAnswer[] = [];
    
    // Act 1 问题
    for (const question of gameStructure.act1.choiceQuestions) {
      questionAnswers.push({
        questionId: question.id,
        correctAnswer: question.correctAnswer,
        explanation: question.explanation,
      });
    }
    
    // Act 2 所有分支的问题
    for (const branch of gameStructure.act2.branches) {
      for (const question of branch.choiceQuestions) {
        questionAnswers.push({
          questionId: question.id,
          correctAnswer: question.correctAnswer,
          explanation: question.explanation,
        });
      }
    }
    
    // Act 3 所有分支的问题
    for (const branch of gameStructure.act3.branches) {
      for (const question of branch.choiceQuestions) {
        questionAnswers.push({
          questionId: question.id,
          correctAnswer: question.correctAnswer,
          explanation: question.explanation,
        });
      }
    }

    // Note: Scoring logic removed - this is a game design tool, not a runtime system
    // Scoring/voting logic should be handled by the gameplay system that consumes this JSON

    const promptTemplate = `
你是一个剧本杀 DM 手册生成专家。请基于以下信息生成完整的 DM（主持人）手册。

${styleInstruction}

【角色信息】
${characters.map((char, idx) => `
${idx + 1}. ${char.name}（${idx === murdererIndex ? '凶手' : '好人'}）
   - 星座：${char.zodiac}
   - 血型：${char.bloodType}
   - MBTI：${char.mbti}
   - 性格：${char.personality}
   - 相貌：${char.appearance}
`).join('\n')}

【世界观】
- 时代：${worldview.era}
- 地点：${worldview.location}
- 社会背景：${worldview.socialContext}

【核心诡计】
- 类型：${coreTrick.trickType}
- 手法：${coreTrick.method}
- 动机：${coreTrick.motive}
- 证据链：${(coreTrick.evidenceChain || []).join(' → ')}

【游戏结构】
序幕：${gameStructure.prologue.backgroundText}

第一幕：${gameStructure.act1.narrative}
- 问题数：${gameStructure.act1.choiceQuestions.length}

第二幕（${gameStructure.act2.branches.length}个分支）：
${gameStructure.act2.branches.map(b => `- ${b.branchId}: ${b.narrative.substring(0, 100)}...`).join('\n')}

第三幕（${gameStructure.act3.branches.length}个分支）：
${gameStructure.act3.branches.map(b => `- ${b.branchId}: ${b.narrative.substring(0, 100)}...`).join('\n')}

终章（${gameStructure.epilogue.endings.length}个结局）：
${gameStructure.epilogue.endings.map(e => `- ${e.endingId} (${e.endingType}): ${e.triggerPath}`).join('\n')}

请生成包含以下内容的 DM 手册（JSON 格式）：
{
  "fullTimeline": "完整时间线（500-800字，串联所有幕的剧情发展）",
  "prologueText": "序幕文本（与 gameStructure.prologue.backgroundText 一致，应用风格润色）",
  "allClues": [
    {
      "clueId": "线索唯一ID",
      "fullDescription": "线索完整描述（200-300字）",
      "relatedCharacters": ["相关角色ID数组"]
    }
  ],
  "hostingGuide": "主持流程指引（800-1000字，包含：开场说明、各幕主持要点、分支切换说明、投票规则、结局判定）",
  "suggestedGameplay": "建议玩法说明（可选，300-500字，包含：推荐的游戏流程、信息分享建议、讨论时间建议等）"
}

注意：
1. fullTimeline 应该清晰展示案件的完整时间线，包括作案前、作案时、作案后的关键事件
2. allClues 应该生成至少 6-10 个线索，覆盖所有三幕，每个线索应该与 coreTrick.evidenceChain 相关
3. hostingGuide 应该详细说明如何主持游戏，包括如何根据投票结果切换分支
4. suggestedGameplay 是可选的建议性文本，不包含具体的计分规则或游戏机制实现
5. 所有文本都应该应用指定的叙事风格
`;

    const dmManualPartial = await this.generationFramework.generate<{
      fullTimeline: string;
      prologueText: string;
      allClues: ClueDetail[];
      hostingGuide: string;
      suggestedGameplay?: string;
    }>({
      promptTemplate,
      variables: {},
    });

    return {
      ...dmManualPartial,
      allBranches,
      questionAnswers,
      finalVoteAnswer: murderer.id,
      allEndings: gameStructure.epilogue.endings,
    };
  }

  /**
   * 生成所有玩家手册（并行生成4份）
   */
  private async generatePlayerManuals(
    input: Stage3Input,
    styleInstruction: string
  ): Promise<PlayerManual[]> {
    const { stage1, stage2 } = input;
    const { characters, worldview, coreTrick, murdererIndex } = stage1;
    const { gameStructure } = stage2;

    // 并行生成4份玩家手册
    const playerManualPromises = characters.map((character, index) =>
      this.generateSinglePlayerManual(
        character,
        index === murdererIndex,
        worldview,
        coreTrick,
        gameStructure,
        styleInstruction
      )
    );

    return Promise.all(playerManualPromises);
  }

  /**
   * 生成单个玩家手册
   */
  private async generateSinglePlayerManual(
    character: Character,
    isMurderer: boolean,
    worldview: Worldview,
    coreTrick: CoreTrick,
    gameStructure: GameStructure,
    styleInstruction: string
  ): Promise<PlayerManual> {
    if (isMurderer) {
      // 凶手手册：完整作案经过 + 所有线索 + 误导策略
      const promptTemplate = `
你是一个剧本杀玩家手册生成专家。请为凶手角色生成完整的玩家手册。

${styleInstruction}

【角色信息】
- 姓名：${character.name}
- 星座：${character.zodiac}
- 血型：${character.bloodType}
- MBTI：${character.mbti}
- 性格：${character.personality}
- 相貌：${character.appearance}

【世界观】
- 时代：${worldview.era}
- 地点：${worldview.location}
- 社会背景：${worldview.socialContext}

【核心诡计】
- 类型：${coreTrick.trickType}
- 手法：${coreTrick.method}
- 动机：${coreTrick.motive}
- 证据链：${(coreTrick.evidenceChain || []).join(' → ')}

【游戏结构概览】
序幕：${gameStructure.prologue.backgroundText.substring(0, 200)}...
第一幕：${gameStructure.act1.narrative.substring(0, 200)}...
第二幕分支数：${gameStructure.act2.branches.length}
第三幕分支数：${gameStructure.act3.branches.length}

请生成凶手的玩家手册（JSON 格式）：
{
  "backgroundStory": "角色背景故事（500-800字，包含角色的过去、与其他角色的关系、来到案发地点的原因等，应用叙事风格）",
  "fullCrimeAccount": "完整作案经过（800-1000字，详细描述作案前、作案时、作案后的全过程，包含所有关键细节和证据）",
  "deceptionStrategies": [
    "误导策略1（200-300字，描述在第一幕中如何误导好人）",
    "误导策略2（200-300字，描述在第二幕各分支中如何误导好人）",
    "误导策略3（200-300字，描述在第三幕各分支中如何误导好人）"
  ]
}

注意：
1. backgroundStory 应该自然融入角色设定，不要直接暴露凶手身份
2. fullCrimeAccount 应该详细到足以让凶手玩家理解整个作案过程
3. deceptionStrategies 应该针对不同幕的剧情提供具体的误导话术方向
4. 所有文本都应该应用指定的叙事风格
`;

      const murdererManual = await this.generationFramework.generate<{
        backgroundStory: string;
        fullCrimeAccount: string;
        deceptionStrategies: string[];
      }>({
        promptTemplate,
        variables: {},
      });

      return {
        characterId: character.id,
        faction: 'Murderer',
        ...murdererManual,
      };
    } else {
      // 好人手册：角色背景 + 信息碎片
      const promptTemplate = `
你是一个剧本杀玩家手册生成专家。请为好人角色生成玩家手册。

${styleInstruction}

【角色信息】
- 姓名：${character.name}
- 星座：${character.zodiac}
- 血型：${character.bloodType}
- MBTI：${character.mbti}
- 性格：${character.personality}
- 相貌：${character.appearance}

【世界观】
- 时代：${worldview.era}
- 地点：${worldview.location}
- 社会背景：${worldview.socialContext}

【核心诡计概览】
- 类型：${coreTrick.trickType}
- 证据链：${(coreTrick.evidenceChain || []).join(' → ')}

【游戏结构概览】
序幕：${gameStructure.prologue.backgroundText.substring(0, 200)}...

请生成好人的玩家手册（JSON 格式）：
{
  "backgroundStory": "角色背景故事（500-800字，包含角色的过去、与其他角色的关系、来到案发地点的原因等，应用叙事风格）",
  "informationFragments": [
    "信息碎片1（150-200字，该角色掌握的部分线索或观察到的细节）",
    "信息碎片2（150-200字，该角色掌握的部分线索或观察到的细节）",
    "信息碎片3（150-200字，该角色掌握的部分线索或观察到的细节）"
  ]
}

注意：
1. backgroundStory 应该自然融入角色设定
2. informationFragments 应该是该角色独有的信息，单独无法锁定凶手
3. 信息碎片应该与核心诡计的证据链相关，但不完整
4. 所有文本都应该应用指定的叙事风格
`;

      const innocentManual = await this.generationFramework.generate<{
        backgroundStory: string;
        informationFragments: string[];
      }>({
        promptTemplate,
        variables: {},
      });

      return {
        characterId: character.id,
        faction: 'Innocent',
        ...innocentManual,
      };
    }
  }

  /**
   * 生成线索卡集合
   */
  private async generateClueCards(
    input: Stage3Input,
    styleInstruction: string
  ): Promise<ClueCard[]> {
    const { stage1, stage2 } = input;
    const { coreTrick } = stage1;
    const { gameStructure } = stage2;

    // 收集所有分支的线索分发信息
    const act2ClueDistributions = gameStructure.act2.branches.flatMap(branch =>
      branch.clueDistribution.map(clueId => ({
        clueId,
        actNumber: 2 as const,
        branchId: branch.branchId,
      }))
    );

    const act3ClueDistributions = gameStructure.act3.branches.flatMap(branch =>
      branch.clueDistribution.map(clueId => ({
        clueId,
        actNumber: 3 as const,
        branchId: branch.branchId,
      }))
    );

    // 合并所有线索ID（去重）
    const allClueIds = new Set<string>();
    
    // 第一幕线索（假设在第一幕叙事中分发）
    // 为简化，我们生成一些基础线索
    for (let i = 1; i <= 3; i++) {
      allClueIds.add(`act1-clue-${i}`);
    }
    
    // 第二幕和第三幕线索
    act2ClueDistributions.forEach(dist => allClueIds.add(dist.clueId));
    act3ClueDistributions.forEach(dist => allClueIds.add(dist.clueId));

    const promptTemplate = `
你是一个剧本杀线索卡生成专家。请基于以下信息生成线索卡集合。

${styleInstruction}

【核心诡计】
- 类型：${coreTrick.trickType}
- 手法：${coreTrick.method}
- 动机：${coreTrick.motive}
- 证据链：${(coreTrick.evidenceChain || []).join(' → ')}

【游戏结构】
第一幕：${gameStructure.act1.narrative.substring(0, 200)}...
第二幕分支数：${gameStructure.act2.branches.length}
第三幕分支数：${gameStructure.act3.branches.length}

【需要生成的线索卡】
请生成至少 8-12 个线索卡，覆盖以下类型：
1. 物证类：凶器、血迹、指纹、毛发等物理证据
2. 证言类：目击者证言、角色陈述、时间线记录
3. 文件类：信件、日记、账单、合同等书面材料
4. 环境类：现场布置、天气状况、地理位置等环境信息

请以 JSON 数组格式返回：
[
  {
    "clueId": "线索唯一ID（例如：act1-clue-1, act2-branch1-clue-1）",
    "name": "线索名称（简短，5-10字）",
    "description": "线索描述（200-300字，详细描述线索内容，应用叙事风格）",
    "belongsToAct": 1 或 2 或 3,
    "belongsToBranch": "分支ID（可选，仅当线索仅在特定分支出现时填写）"
  }
]

注意：
1. 每个线索应该与核心诡计的证据链相关
2. 线索描述应该详细但不直接指明凶手
3. 第一幕的线索不应该有 belongsToBranch 字段
4. 第二幕和第三幕的线索可能绑定到特定分支
5. 所有文本都应该应用指定的叙事风格
`;

    const clueCards = await this.generationFramework.generate<ClueCard[]>({
      promptTemplate,
      variables: {},
    });

    return clueCards;
  }
}
