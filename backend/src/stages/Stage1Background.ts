import { v4 as uuidv4 } from 'uuid';
import { StageInterface } from '../pipeline/StageInterface';
import { PipelineContext } from '../pipeline/PipelineContext';
import {
  PlayerInput,
  Stage1Output,
  Character,
  Worldview,
  CoreTrick,
  ScriptStyle,
} from '../types';
import { GenerationFramework } from '../framework/GenerationFramework';
import { UsedTrickRecord } from '../tricks/UsedTrickRecord';
import { TrickLibrary } from '../tricks/TrickLibrary';
import { CharacterRepository } from '../db/CharacterRepository';

/**
 * Stage 1: 背景内容生成
 * 
 * 并行生成4个角色、世界观和核心诡计。
 * 支持角色复用逻辑（从数据库加载已有角色）。
 * 生成完成后指定1个角色为凶手。
 */
export class Stage1Background implements StageInterface<PlayerInput, Stage1Output> {
  readonly inputSchema = {
    type: 'object',
    properties: {
      scriptStyle: { type: 'string', nullable: true },
      diversitySeed: { type: 'string', nullable: true },
      pluginConfig: { type: 'array', nullable: true },
      gameplayMode: { type: 'string', nullable: true },
      reuseCharacterIds: { type: 'array', items: { type: 'string' }, nullable: true },
    },
    additionalProperties: true,
  };

  readonly outputSchema = {
    type: 'object',
    properties: {
      characters: {
        type: 'array',
        items: {
          type: 'object',
          properties: {
            id: { type: 'string' },
            name: { type: 'string' },
            zodiac: { type: 'string' },
            bloodType: { type: 'string', enum: ['A', 'B', 'AB', 'O'] },
            personality: { type: 'string' },
            appearance: { type: 'string' },
            mbti: { type: 'string' },
          },
          required: ['id', 'name', 'zodiac', 'bloodType', 'personality', 'appearance', 'mbti'],
        },
        minItems: 4,
        maxItems: 4,
      },
      worldview: {
        type: 'object',
        properties: {
          era: { type: 'string' },
          location: { type: 'string' },
          socialContext: { type: 'string' },
          scriptStyle: { type: 'string' },
        },
        required: ['era', 'location', 'socialContext', 'scriptStyle'],
      },
      coreTrick: {
        type: 'object',
        properties: {
          trickType: { type: 'string' },
          method: { type: 'string' },
          motive: { type: 'string' },
          evidenceChain: { type: 'array', items: { type: 'string' } },
        },
        required: ['trickType', 'method', 'motive', 'evidenceChain'],
      },
      murdererIndex: { type: 'number', minimum: 0, maximum: 3 },
    },
    required: ['characters', 'worldview', 'coreTrick', 'murdererIndex'],
  };

  constructor(
    private generationFramework: GenerationFramework,
    private usedTrickRecord: UsedTrickRecord,
    private characterRepository: CharacterRepository
  ) {}

  async execute(input: PlayerInput, context: PipelineContext): Promise<Stage1Output> {
    const scriptStyle = input.scriptStyle || ScriptStyle.DETECTIVE;
    const diversitySeed = context.diversitySeed;

    // 处理角色复用逻辑
    const { reusedCharacters, charactersToGenerate } = await this.handleCharacterReuse(
      input.reuseCharacterIds || []
    );

    // 并行生成：剩余角色、世界观、核心诡计
    const [newCharacters, worldview, coreTrick] = await Promise.all([
      this.generateCharacters(charactersToGenerate, diversitySeed),
      this.generateWorldview(scriptStyle, diversitySeed),
      this.generateCoreTrick(diversitySeed),
    ]);

    // 合并复用角色和新生成角色
    const allCharacters = [...reusedCharacters, ...newCharacters];

    // 指定凶手（随机选择一个角色）
    const murdererIndex = Math.floor(Math.random() * 4);

    return {
      characters: allCharacters,
      worldview,
      coreTrick,
      murdererIndex,
    };
  }

  /**
   * 处理角色复用逻辑
   * 从数据库加载指定角色，计算需要新生成的角色数量
   */
  private async handleCharacterReuse(
    reuseCharacterIds: string[]
  ): Promise<{ reusedCharacters: Character[]; charactersToGenerate: number }> {
    const reusedCharacters: Character[] = [];

    // 加载复用角色
    for (const characterId of reuseCharacterIds) {
      const characterRecord = await this.characterRepository.findById(characterId);
      if (characterRecord) {
        // 将 CharacterRecord 转换为 Character
        const character: Character = {
          id: characterRecord.characterId,
          name: characterRecord.name,
          zodiac: characterRecord.zodiac,
          bloodType: characterRecord.bloodType,
          personality: characterRecord.personality,
          appearance: characterRecord.appearance,
          mbti: characterRecord.mbti,
        };
        reusedCharacters.push(character);
      } else {
        console.warn(`Character ${characterId} not found in database, will generate new character`);
      }
    }

    // 计算需要新生成的角色数量
    const charactersToGenerate = 4 - reusedCharacters.length;

    return { reusedCharacters, charactersToGenerate };
  }

  /**
   * 生成指定数量的角色
   */
  private async generateCharacters(count: number, diversitySeed: string): Promise<Character[]> {
    if (count === 0) {
      return [];
    }

    const promptTemplate = `
你是一个剧本杀角色生成专家。请生成 {{count}} 个独特的角色，每个角色包含以下属性：
- name: 角色姓名
- zodiac: 星座（十二星座之一）
- bloodType: 血型（A、B、AB、O 之一）
- personality: 性格描述（50-100字）
- appearance: 相貌描述（50-100字）
- mbti: MBTI 类型（16种之一）

多样性种子：{{diversitySeed}}

请确保角色之间有明显差异，避免重复或相似的设定。

请以 JSON 数组格式返回，每个角色不包含 id 字段（id 将自动生成）：
[
  {
    "name": "角色姓名",
    "zodiac": "星座",
    "bloodType": "血型",
    "personality": "性格描述",
    "appearance": "相貌描述",
    "mbti": "MBTI类型"
  }
]
`;

    const characters = await this.generationFramework.generate<Omit<Character, 'id'>[]>({
      promptTemplate,
      variables: { count, diversitySeed },
    });

    // 为每个角色生成 UUID
    return characters.map((char) => ({
      ...char,
      id: uuidv4(),
    }));
  }

  /**
   * 生成世界观
   */
  private async generateWorldview(
    scriptStyle: ScriptStyle,
    diversitySeed: string
  ): Promise<Worldview> {
    const styleDescriptions: Record<ScriptStyle, string> = {
      [ScriptStyle.DETECTIVE]: '正统侦探风格（悬疑）：严密逻辑推理，叙事冷静克制',
      [ScriptStyle.DRAMA]: '戏影侦探风格（搞笑）：幽默搞笑，谐音梗，喜剧反转',
      [ScriptStyle.DISCOVER]: '寻迹侦探风格（探索）：多分支多结局，隐藏内容，可重玩',
      [ScriptStyle.DESTINY]: '命运侦探风格（浪漫）：命运交织，唯美抒情，情感线索',
      [ScriptStyle.DREAM]: '幻梦侦探风格（叙诡）：梦幻叙事，叙述性诡计，真假难辨',
      [ScriptStyle.DIMENSION]: '赛博侦探风格（科幻）：高科技设定，赛博朋克，未来元素',
      [ScriptStyle.DEATH]: '幽冥侦探风格（恐怖）：恐怖叙事，民俗/日式/哥特/克苏鲁',
    };

    const promptTemplate = `
你是一个剧本杀世界观设计专家。请生成一个独特的世界观背景，包含以下属性：
- era: 时代背景（例如：现代、民国、未来、古代等）
- location: 地点设定（例如：孤岛别墅、都市公寓、太空站等）
- socialContext: 社会环境描述（100-200字，描述故事发生的社会背景、氛围）

叙事风格：{{styleDescription}}
多样性种子：{{diversitySeed}}

请确保世界观与叙事风格相匹配，营造合适的氛围基调。

请以 JSON 格式返回（不包含 scriptStyle 字段，该字段将自动添加）：
{
  "era": "时代背景",
  "location": "地点设定",
  "socialContext": "社会环境描述"
}
`;

    const worldviewWithoutStyle = await this.generationFramework.generate<Omit<Worldview, 'scriptStyle'>>({
      promptTemplate,
      variables: {
        styleDescription: styleDescriptions[scriptStyle],
        diversitySeed,
      },
    });

    return {
      ...worldviewWithoutStyle,
      scriptStyle,
    };
  }

  /**
   * 生成核心诡计
   */
  private async generateCoreTrick(diversitySeed: string): Promise<CoreTrick> {
    // 从 UsedTrickRecord 选择一个未使用的诡计类型
    const trickType = this.usedTrickRecord.selectTrickType();
    const trickDefinition = TrickLibrary.getTrickByType(trickType);

    if (!trickDefinition) {
      throw new Error(`Trick type ${trickType} not found in library`);
    }

    const promptTemplate = `
你是一个推理诡计设计专家。请基于以下诡计类型生成一个核心诡计：

诡计类型：{{trickName}}
诡计描述：{{trickDescription}}
常见手法：{{commonMethods}}

多样性种子：{{diversitySeed}}

请生成包含以下内容的核心诡计：
- method: 作案手法（200-300字，详细描述凶手如何实施诡计）
- motive: 作案动机（100-150字，描述凶手的动机和背景）
- evidenceChain: 关键证据链（数组，3-5个关键证据，按时间顺序排列）

请以 JSON 格式返回（不包含 trickType 字段，该字段将自动添加）：
{
  "method": "作案手法描述",
  "motive": "作案动机描述",
  "evidenceChain": ["证据1", "证据2", "证据3"]
}
`;

    const coreTrickWithoutType = await this.generationFramework.generate<Omit<CoreTrick, 'trickType'>>({
      promptTemplate,
      variables: {
        trickName: trickDefinition.name,
        trickDescription: trickDefinition.description,
        commonMethods: trickDefinition.commonMethods.join('、'),
        diversitySeed,
      },
    });

    return {
      ...coreTrickWithoutType,
      trickType,
    };
  }
}
