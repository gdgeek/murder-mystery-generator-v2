import { v4 as uuidv4 } from 'uuid';
import { GameplayStageInterface } from '../../pipeline/StageInterface';
import { PipelineContext } from '../../pipeline/PipelineContext';
import {
  Stage2Input,
  Stage2Output,
  GameplayMode,
  GameplayModeConfig,
  FACTION_BATTLE_CONFIG,
  GameStructure,
  Prologue,
  Act,
  BranchedAct,
  Branch,
  Epilogue,
  ChoiceQuestion,
  ActVote,
  Ending,
  EndingType,
} from '../../types';
import { GenerationFramework } from '../../framework/GenerationFramework';

/**
 * Stage2FactionBattle - 阵营博弈玩法实现
 * 
 * 当前唯一实现的 Stage 2 玩法模式。
 * 固定4人（3好人+1凶手），好人持有信息碎片，凶手持有完整信息和误导策略。
 * 游戏包含5个部分：Prologue → Act 1 → Act 2 (branched) → Act 3 (branched) → Epilogue
 */
export class Stage2FactionBattle implements GameplayStageInterface {
  readonly gameplayConfig: GameplayModeConfig = FACTION_BATTLE_CONFIG;

  readonly inputSchema = {
    type: 'object',
    properties: {
      characters: { type: 'array', minItems: 4, maxItems: 4 },
      worldview: { type: 'object' },
      coreTrick: { type: 'object' },
      murdererIndex: { type: 'number', minimum: 0, maximum: 3 },
      gameplayMode: { type: 'string' },
    },
    required: ['characters', 'worldview', 'coreTrick', 'murdererIndex', 'gameplayMode'],
  };

  readonly outputSchema = {
    type: 'object',
    properties: {
      gameStructure: { type: 'object' },
    },
    required: ['gameStructure'],
  };

  constructor(private generationFramework: GenerationFramework) {}

  async execute(input: Stage2Input, context: PipelineContext): Promise<Stage2Output> {
    // 验证玩法模式
    if (input.gameplayMode !== GameplayMode.FACTION_BATTLE) {
      throw new Error(
        `Stage2FactionBattle only supports FACTION_BATTLE mode, got: ${input.gameplayMode}`
      );
    }

    // 生成游戏架构
    const gameStructure = await this.generateGameStructure(input, context);

    // 生成信息碎片和误导策略
    await this.generateInformationAndStrategies(input, gameStructure, context);

    return { gameStructure };
  }

  /**
   * 生成完整游戏架构
   */
  private async generateGameStructure(
    input: Stage2Input,
    _context: PipelineContext
  ): Promise<GameStructure> {
    // 生成序幕
    const prologue = await this.generatePrologue(input);

    // 生成第一幕
    const act1 = await this.generateAct1(input);

    // 生成第二幕（分支）
    const act2 = await this.generateAct2(input, act1);

    // 生成第三幕（分支）
    const act3 = await this.generateAct3(input, act2);

    // 生成终章（结局）
    const epilogue = await this.generateEpilogue(input, act1, act2, act3);

    return {
      prologue,
      act1,
      act2,
      act3,
      epilogue,
    };
  }

  /**
   * 生成序幕 - 仅含背景信息，不可玩
   */
  private async generatePrologue(input: Stage2Input): Promise<Prologue> {
    const promptTemplate = `
你是一个剧本杀序幕设计专家。请基于以下信息生成游戏序幕：

世界观：
- 时代背景：{{era}}
- 地点设定：{{location}}
- 社会环境：{{socialContext}}

角色列表：
{{characterList}}

核心诡计：
- 诡计类型：{{trickType}}
- 作案动机：{{motive}}

请生成一段序幕背景文本（300-500字），包含：
1. 世界观的氛围营造
2. 角色的初步介绍（不透露凶手身份）
3. 案件发生前的背景铺垫

注意：序幕仅供玩家阅读，不包含任何互动或选择。

请以 JSON 格式返回：
{
  "backgroundText": "序幕背景文本"
}
`;

    const characterList = input.characters
      .map((char, idx) => `${idx + 1}. ${char.name} - ${char.personality}`)
      .join('\n');

    const result = await this.generationFramework.generate<Prologue>({
      promptTemplate,
      variables: {
        era: input.worldview.era,
        location: input.worldview.location,
        socialContext: input.worldview.socialContext,
        characterList,
        trickType: input.coreTrick.trickType,
        motive: input.coreTrick.motive,
      },
    });

    return result;
  }

  /**
   * 生成第一幕 - 无分支，至少2道选择题，最后一道为分支题
   */
  private async generateAct1(input: Stage2Input): Promise<Act> {
    const promptTemplate = `
你是一个剧本杀第一幕设计专家。请基于以下信息生成第一幕内容：

世界观：
- 时代背景：{{era}}
- 地点设定：{{location}}

角色列表：
{{characterList}}

核心诡计：
- 作案手法：{{method}}
- 关键证据链：{{evidenceChain}}

凶手是：{{murdererName}}

请生成第一幕内容，包含：
1. narrative: 剧情文本（400-600字），描述案件发生的经过，提供初步线索
2. choiceQuestions: 至少3道选择题（每题4个选项），前面的题目测试推理能力，最后一道为分支题
3. actVote: 幕末投票提示

要求：
- 最后一道题必须是分支题（isBranchingQuestion: true），其投票结果将决定第二幕的分支走向
- 每道题的 scoreValue 为 1
- 每道题需要有清晰的答案解析

请以 JSON 格式返回：
{
  "narrative": "第一幕剧情文本",
  "choiceQuestions": [
    {
      "id": "act1-q1",
      "questionText": "问题文本",
      "options": ["选项A", "选项B", "选项C", "选项D"],
      "correctAnswer": "选项A",
      "explanation": "答案解析",
      "isBranchingQuestion": false,
      "scoreValue": 1
    }
  ],
  "actVote": {
    "prompt": "请投票选出你认为的凶手",
    "isFinalVote": false
  }
}
`;

    const characterList = input.characters
      .map((char, idx) => `${idx + 1}. ${char.name} - ${char.personality}`)
      .join('\n');

    const murdererName = input.characters[input.murdererIndex].name;

    const result = await this.generationFramework.generate<{
      narrative: string;
      choiceQuestions: ChoiceQuestion[];
      actVote: ActVote;
    }>({
      promptTemplate,
      variables: {
        era: input.worldview.era,
        location: input.worldview.location,
        characterList,
        method: input.coreTrick.method,
        evidenceChain: (input.coreTrick.evidenceChain || []).join('、'),
        murdererName,
      },
    });

    // 确保最后一道题是分支题
    if (result.choiceQuestions && result.choiceQuestions.length > 0) {
      result.choiceQuestions[result.choiceQuestions.length - 1].isBranchingQuestion = true;
    }

    return {
      actNumber: 1,
      ...result,
    };
  }

  /**
   * 生成第二幕 - 至少2个分支，由第一幕的分支题决定
   */
  private async generateAct2(input: Stage2Input, act1: Act): Promise<BranchedAct> {
    // 获取第一幕的分支题
    const branchingQuestion = act1.choiceQuestions?.find((q) => q.isBranchingQuestion);
    if (!branchingQuestion) {
      throw new Error('Act 1 must have a branching question');
    }

    // 生成至少2个分支
    const branches: Branch[] = [];

    // 分支1：多数玩家选择正确答案
    const branch1 = await this.generateBranch(
      input,
      2,
      1,
      `多数玩家选择了正确答案：${branchingQuestion.correctAnswer}`,
      'branch2-correct'
    );
    branches.push(branch1);

    // 分支2：多数玩家选择错误答案
    const wrongAnswer = branchingQuestion.options.find(
      (opt) => opt !== branchingQuestion.correctAnswer
    ) || branchingQuestion.options[0];
    const branch2 = await this.generateBranch(
      input,
      2,
      1,
      `多数玩家选择了错误答案：${wrongAnswer}`,
      'branch2-wrong'
    );
    branches.push(branch2);

    return {
      actNumber: 2,
      branches,
    };
  }

  /**
   * 生成第三幕 - 至少2个分支，由第二幕的分支题决定
   */
  private async generateAct3(input: Stage2Input, act2: BranchedAct): Promise<BranchedAct> {
    const branches: Branch[] = [];

    // 为第二幕的每个分支生成对应的第三幕分支
    for (const act2Branch of act2.branches) {
      // 获取第二幕该分支的分支题
      const branchingQuestion = act2Branch.choiceQuestions.find((q) => q.isBranchingQuestion);
      if (!branchingQuestion) {
        throw new Error(`Act 2 branch ${act2Branch.branchId} must have a branching question`);
      }

      // 为正确答案生成分支
      const branch1 = await this.generateBranch(
        input,
        3,
        2,
        `从第二幕分支 ${act2Branch.branchId} 进入，多数玩家选择了正确答案：${branchingQuestion.correctAnswer}`,
        `branch3-${act2Branch.branchId}-correct`,
        true // 第三幕的最后一题是 Final Vote
      );
      branches.push(branch1);

      // 为错误答案生成分支
      const wrongAnswer = branchingQuestion.options.find(
        (opt) => opt !== branchingQuestion.correctAnswer
      ) || branchingQuestion.options[0];
      const branch2 = await this.generateBranch(
        input,
        3,
        2,
        `从第二幕分支 ${act2Branch.branchId} 进入，多数玩家选择了错误答案：${wrongAnswer}`,
        `branch3-${act2Branch.branchId}-wrong`,
        true // 第三幕的最后一题是 Final Vote
      );
      branches.push(branch2);
    }

    return {
      actNumber: 3,
      branches,
    };
  }

  /**
   * 生成终章 - 至少3个结局，覆盖3种结局类型
   */
  private async generateEpilogue(
    input: Stage2Input,
    _act1: Act,
    _act2: BranchedAct,
    act3: BranchedAct
  ): Promise<Epilogue> {
    const endings: Ending[] = [];

    // 为每个第三幕分支生成对应的结局
    // 确保至少有3种结局类型（Murderer_Escapes, Innocents_Win, Partial_Truth）
    const endingTypes: EndingType[] = ['Murderer_Escapes', 'Innocents_Win', 'Partial_Truth'];
    let endingTypeIndex = 0;

    for (const act3Branch of act3.branches) {
      // 循环使用结局类型，确保3种类型都至少出现一次
      const endingType = endingTypes[endingTypeIndex % endingTypes.length];
      endingTypeIndex++;

      const ending = await this.generateEnding(
        input,
        act3Branch,
        endingType
      );
      endings.push(ending);
    }

    return { endings };
  }

  /**
   * 生成单个结局
   * 
   * @param input - Stage 2 输入
   * @param act3Branch - 第三幕分支
   * @param endingType - 结局类型
   */
  private async generateEnding(
    input: Stage2Input,
    act3Branch: Branch,
    endingType: EndingType
  ): Promise<Ending> {
    const endingTypeDescriptions: Record<EndingType, string> = {
      Murderer_Escapes: '凶手脱罪：凶手成功误导好人，逃脱法律制裁',
      Innocents_Win: '好人胜利：好人成功锁定凶手，真相大白',
      Partial_Truth: '部分真相揭露：部分真相被揭露，但凶手的某些秘密仍未公开',
    };

    const promptTemplate = `
你是一个剧本杀结局设计专家。请基于以下信息生成一个结局：

核心诡计：
- 作案手法：{{method}}
- 作案动机：{{motive}}

凶手是：{{murdererName}}

第三幕分支：{{branchId}}
分支剧情概要：{{branchNarrative}}

结局类型：{{endingType}}
结局类型描述：{{endingTypeDesc}}

请生成结局内容（300-500字），包含：
1. 凶手的最终命运
2. 好人的结局
3. 案件的社会影响或后续发展
4. 与前面选择路径的因果关系

请以 JSON 格式返回：
{
  "narrativeText": "结局故事文本",
  "triggerPath": "触发路径描述（例如：第一幕选择A → 第二幕分支X → 第三幕分支Y）"
}
`;

    const murdererName = input.characters[input.murdererIndex].name;

    const result = await this.generationFramework.generate<{
      narrativeText: string;
      triggerPath: string;
    }>({
      promptTemplate,
      variables: {
        method: input.coreTrick.method,
        motive: input.coreTrick.motive,
        murdererName,
        branchId: act3Branch.branchId,
        branchNarrative: act3Branch.narrative.substring(0, 200) + '...',
        endingType,
        endingTypeDesc: endingTypeDescriptions[endingType],
      },
    });

    return {
      endingId: uuidv4(),
      endingType,
      ...result,
    };
  }

  /**
   * 生成单个分支
   * 
   * @param input - Stage 2 输入
   * @param actNumber - 幕数（2或3）
   * @param previousActNumber - 前一幕的幕数（1或2）
   * @param branchConditionDesc - 分支触发条件描述
   * @param branchId - 分支ID
   * @param isFinalVote - 是否为最终投票（第三幕为true）
   */
  private async generateBranch(
    input: Stage2Input,
    actNumber: 2 | 3,
    previousActNumber: 1 | 2,
    branchConditionDesc: string,
    branchId: string,
    isFinalVote: boolean = false
  ): Promise<Branch> {
    const promptTemplate = `
你是一个剧本杀分支剧情设计专家。请基于以下信息生成第{{actNumber}}幕的一个分支：

世界观：
- 时代背景：{{era}}
- 地点设定：{{location}}

角色列表：
{{characterList}}

核心诡计：
- 作案手法：{{method}}
- 关键证据链：{{evidenceChain}}

凶手是：{{murdererName}}

分支触发条件：{{branchConditionDesc}}

请生成分支内容，包含：
1. narrative: 剧情文本（400-600字），根据分支条件展开不同的剧情走向
2. clueDistribution: 本幕分发的线索卡ID列表（3-5个，格式如 ["clue-act{{actNumber}}-1", "clue-act{{actNumber}}-2"]）
3. choiceQuestions: 至少3道选择题（每题4个选项）{{finalVoteNote}}
4. actVote: 幕末投票提示

要求：
- 剧情要与前面的选择结果有因果关系
- 线索要逐步揭示真相
{{branchingQuestionNote}}
- 每道题的 scoreValue 为 1

请以 JSON 格式返回：
{
  "narrative": "分支剧情文本",
  "clueDistribution": ["clue-act{{actNumber}}-1", "clue-act{{actNumber}}-2", "clue-act{{actNumber}}-3"],
  "choiceQuestions": [
    {
      "id": "act{{actNumber}}-{{branchId}}-q1",
      "questionText": "问题文本",
      "options": ["选项A", "选项B", "选项C", "选项D"],
      "correctAnswer": "选项A",
      "explanation": "答案解析",
      "isBranchingQuestion": false,
      "scoreValue": 1
    }
  ],
  "actVote": {
    "prompt": "请投票选出你认为的凶手",
    "isFinalVote": {{isFinalVote}}
  }
}
`;

    const characterList = input.characters
      .map((char, idx) => `${idx + 1}. ${char.name} - ${char.personality}`)
      .join('\n');

    const murdererName = input.characters[input.murdererIndex].name;

    const finalVoteNote = isFinalVote
      ? '，最后一道题不是分支题，而是最终投凶手投票'
      : '，最后一道题为分支题（isBranchingQuestion: true）';

    const branchingQuestionNote = isFinalVote
      ? '- 最后一道题不是分支题，是最终投票'
      : '- 最后一道题必须是分支题（isBranchingQuestion: true），其投票结果将决定下一幕的分支走向';

    const result = await this.generationFramework.generate<{
      narrative: string;
      clueDistribution: string[];
      choiceQuestions: ChoiceQuestion[];
      actVote: ActVote;
    }>({
      promptTemplate,
      variables: {
        actNumber,
        era: input.worldview.era,
        location: input.worldview.location,
        characterList,
        method: input.coreTrick.method,
        evidenceChain: (input.coreTrick.evidenceChain || []).join('、'),
        murdererName,
        branchConditionDesc,
        branchId,
        isFinalVote,
        finalVoteNote,
        branchingQuestionNote,
      },
    });

    // 确保最后一道题的分支属性正确
    if (result.choiceQuestions.length > 0) {
      if (isFinalVote) {
        // 第三幕：最后一题不是分支题
        result.choiceQuestions[result.choiceQuestions.length - 1].isBranchingQuestion = false;
      } else {
        // 第二幕：最后一题是分支题
        result.choiceQuestions[result.choiceQuestions.length - 1].isBranchingQuestion = true;
      }
    }

    return {
      branchId,
      branchCondition: {
        previousActNumber,
        requiredVoteResult: branchConditionDesc,
      },
      ...result,
    };
  }

  /**
   * 生成信息碎片和误导策略
   * 
   * 为3个好人分配信息碎片，为凶手分配误导策略。
   * 信息碎片要求：单个好人无法独立锁定凶手，但3个好人合并后可以唯一锁定。
   */
  private async generateInformationAndStrategies(
    input: Stage2Input,
    gameStructure: GameStructure,
    context: PipelineContext
  ): Promise<void> {
    const murdererName = input.characters[input.murdererIndex].name;
    const innocentNames = input.characters
      .filter((_, idx) => idx !== input.murdererIndex)
      .map((char) => char.name);

    const promptTemplate = `
你是一个剧本杀信息分配专家。请基于以下信息生成信息碎片和误导策略：

核心诡计：
- 作案手法：{{method}}
- 作案动机：{{motive}}
- 关键证据链：{{evidenceChain}}

凶手是：{{murdererName}}
好人是：{{innocentNames}}

游戏架构概览：
- 第一幕：{{act1Summary}}
- 第二幕分支数：{{act2BranchCount}}
- 第三幕分支数：{{act3BranchCount}}

请生成：
1. informationFragments: 为3个好人各分配一组信息碎片（每人2-3条），要求：
   - 单个好人的信息碎片不足以独立锁定凶手
   - 3个好人的信息碎片合并后可以唯一锁定凶手
   - 信息碎片要与证据链相关

2. deceptionStrategies: 为凶手生成误导策略（3-5条），包含：
   - 在第一幕中如何误导好人
   - 在第二幕各分支中如何误导好人
   - 在第三幕各分支中如何误导好人

请以 JSON 格式返回：
{
  "innocentFragments": [
    {
      "characterName": "好人1姓名",
      "fragments": ["信息碎片1", "信息碎片2"]
    },
    {
      "characterName": "好人2姓名",
      "fragments": ["信息碎片1", "信息碎片2"]
    },
    {
      "characterName": "好人3姓名",
      "fragments": ["信息碎片1", "信息碎片2"]
    }
  ],
  "murdererStrategies": ["误导策略1", "误导策略2", "误导策略3"]
}
`;

    const act1Summary = `${gameStructure.act1.choiceQuestions.length}道选择题`;
    const act2BranchCount = gameStructure.act2.branches.length;
    const act3BranchCount = gameStructure.act3.branches.length;

    const result = await this.generationFramework.generate<{
      innocentFragments: Array<{ characterName: string; fragments: string[] }>;
      murdererStrategies: string[];
    }>({
      promptTemplate,
      variables: {
        method: input.coreTrick.method,
        motive: input.coreTrick.motive,
        evidenceChain: (input.coreTrick.evidenceChain || []).join('、'),
        murdererName,
        innocentNames: innocentNames.join('、'),
        act1Summary,
        act2BranchCount,
        act3BranchCount,
      },
    });

    // 将信息碎片和误导策略存储到 context 中，供 Stage 3 使用
    context.stage2Output = {
      gameStructure,
      informationFragments: result.innocentFragments,
      deceptionStrategies: result.murdererStrategies,
    } as any; // 临时使用 any，因为 Stage2Output 类型不包含这些字段
  }
}
