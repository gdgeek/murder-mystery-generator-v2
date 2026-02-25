import { ScriptStyle } from '../types';

/**
 * 叙事风格定义 - 包含风格的详细描述和 Prompt 指令模板
 */
export interface ScriptStyleDefinition {
  style: ScriptStyle;
  displayName: string;
  description: string;
  promptTemplate: string;
  toneKeywords: string[];
  narrativeGuidelines: string[];
}

/**
 * 叙事风格模块 - 管理7种预定义的叙事风格
 * 影响 Stage 3 生成的文档文字表达风格，不改变核心剧情逻辑
 */
export class ScriptStyleManager {
  private static readonly styles: Record<ScriptStyle, ScriptStyleDefinition> = {
    [ScriptStyle.DETECTIVE]: {
      style: ScriptStyle.DETECTIVE,
      displayName: '正统侦探（悬疑）',
      description: '严密逻辑推理，叙事冷静克制，注重证据链和推理过程',
      promptTemplate: `请以正统侦探小说的风格撰写内容：
- 保持冷静、客观的叙述语气
- 强调逻辑推理和证据链
- 使用精确、克制的语言
- 注重细节描写和线索铺垫
- 避免过度情感化或夸张的表达`,
      toneKeywords: ['冷静', '理性', '严谨', '逻辑', '克制'],
      narrativeGuidelines: [
        '使用第三人称全知视角或限制视角',
        '详细描述现场细节和物证',
        '强调时间线和因果关系',
        '保持悬念但不故弄玄虚',
      ],
    },
    [ScriptStyle.DRAMA]: {
      style: ScriptStyle.DRAMA,
      displayName: '戏影侦探（搞笑）',
      description: '幽默搞笑基调，谐音梗、无厘头桥段和喜剧反转，角色性格夸张滑稽',
      promptTemplate: `请以喜剧侦探的风格撰写内容：
- 使用幽默、轻松的语气
- 加入谐音梗和文字游戏
- 设计无厘头的桥段和喜剧反转
- 角色性格可以夸张、滑稽
- 保持推理核心但增加娱乐性`,
      toneKeywords: ['幽默', '搞笑', '轻松', '夸张', '反转'],
      narrativeGuidelines: [
        '角色对话可以加入冷笑话和吐槽',
        '适当使用夸张的比喻和形容',
        '设计意外的喜剧情节',
        '保持推理逻辑但不过于严肃',
      ],
    },
    [ScriptStyle.DISCOVER]: {
      style: ScriptStyle.DISCOVER,
      displayName: '寻迹侦探（探索）',
      description: '多分支多结局架构，大量隐藏内容，鼓励主动探索，注重可重玩性',
      promptTemplate: `请以探索式侦探的风格撰写内容：
- 设置多层次的线索和隐藏信息
- 鼓励玩家主动探索和发现
- 提供多种解读和推理路径
- 埋藏彩蛋和隐藏细节
- 强调选择的重要性和后果`,
      toneKeywords: ['探索', '发现', '隐藏', '多样', '互动'],
      narrativeGuidelines: [
        '在描述中埋藏可选的线索',
        '提供多个调查方向',
        '设计可以被忽略但有价值的细节',
        '强调玩家选择对剧情的影响',
      ],
    },
    [ScriptStyle.DESTINY]: {
      style: ScriptStyle.DESTINY,
      displayName: '命运侦探（浪漫）',
      description: '命运交织与浪漫情感基调，叙事唯美抒情，情感线与线索交织',
      promptTemplate: `请以浪漫侦探的风格撰写内容：
- 使用优美、抒情的语言
- 强调人物之间的情感联系
- 将命运和宿命感融入叙事
- 注重氛围营造和情感渲染
- 让推理与情感线索交织`,
      toneKeywords: ['浪漫', '唯美', '命运', '情感', '抒情'],
      narrativeGuidelines: [
        '使用诗意的比喻和意象',
        '强调角色的内心世界和情感',
        '将案件与人物命运联系起来',
        '营造唯美或忧伤的氛围',
      ],
    },
    [ScriptStyle.DREAM]: {
      style: ScriptStyle.DREAM,
      displayName: '幻梦侦探（叙诡）',
      description: '梦幻叙事手法，真实与幻想交替，叙述性诡计，真假难辨',
      promptTemplate: `请以幻梦侦探的风格撰写内容：
- 模糊现实与幻想的界限
- 使用非线性或多重叙事
- 设计叙述性诡计和不可靠叙述者
- 营造梦幻、超现实的氛围
- 让读者质疑所见所闻的真实性`,
      toneKeywords: ['梦幻', '超现实', '模糊', '诡异', '多重'],
      narrativeGuidelines: [
        '使用意识流或碎片化叙事',
        '设置多重现实或时间线',
        '让叙述者的可靠性成为谜题',
        '营造亦真亦幻的氛围',
      ],
    },
    [ScriptStyle.DIMENSION]: {
      style: ScriptStyle.DIMENSION,
      displayName: '赛博侦探（科幻）',
      description: '高科技设定，赛博朋克或太空歌剧美学，未来科技元素',
      promptTemplate: `请以科幻侦探的风格撰写内容：
- 融入未来科技和高科技元素
- 使用赛博朋克或太空歌剧的美学
- 描述先进的侦查工具和技术
- 探讨科技对社会和人性的影响
- 保持硬科幻的逻辑性`,
      toneKeywords: ['科技', '未来', '赛博', '高科技', '冷峻'],
      narrativeGuidelines: [
        '详细描述科技设备和系统',
        '使用科技术语和未来设定',
        '探讨人工智能、虚拟现实等主题',
        '营造赛博朋克的氛围',
      ],
    },
    [ScriptStyle.DEATH]: {
      style: ScriptStyle.DEATH,
      displayName: '幽冥侦探（恐怖）',
      description: '恐怖叙事，可融合民俗恐怖、日式恐怖、哥特式恐怖、克苏鲁恐怖等子类型',
      promptTemplate: `请以恐怖侦探的风格撰写内容：
- 营造紧张、压抑的恐怖氛围
- 使用阴森、诡异的描写
- 融入超自然或心理恐怖元素
- 强调未知和不可名状的恐惧
- 可以借鉴民俗、日式、哥特或克苏鲁恐怖`,
      toneKeywords: ['恐怖', '阴森', '诡异', '压抑', '未知'],
      narrativeGuidelines: [
        '详细描写令人不安的细节',
        '使用暗示和留白制造恐惧',
        '营造孤立、封闭的环境',
        '强调角色的恐惧和无助',
      ],
    },
  };

  /**
   * 获取指定风格的定义
   */
  static getStyleDefinition(style: ScriptStyle): ScriptStyleDefinition {
    return this.styles[style];
  }

  /**
   * 获取所有风格定义
   */
  static getAllStyleDefinitions(): ScriptStyleDefinition[] {
    return Object.values(this.styles);
  }

  /**
   * 获取默认风格（DETECTIVE）
   */
  static getDefaultStyle(): ScriptStyle {
    return ScriptStyle.DETECTIVE;
  }

  /**
   * 获取风格的 Prompt 模板
   */
  static getPromptTemplate(style: ScriptStyle): string {
    return this.styles[style].promptTemplate;
  }

  /**
   * 获取风格的语气关键词
   */
  static getToneKeywords(style: ScriptStyle): string[] {
    return this.styles[style].toneKeywords;
  }

  /**
   * 获取风格的叙事指南
   */
  static getNarrativeGuidelines(style: ScriptStyle): string[] {
    return this.styles[style].narrativeGuidelines;
  }

  /**
   * 生成完整的风格指令（用于 LLM Prompt）
   */
  static generateStyleInstruction(style: ScriptStyle): string {
    const definition = this.styles[style];
    return `
【叙事风格】${definition.displayName}
${definition.description}

${definition.promptTemplate}

【语气关键词】${definition.toneKeywords.join('、')}

【叙事指南】
${definition.narrativeGuidelines.map((guideline, index) => `${index + 1}. ${guideline}`).join('\n')}
`.trim();
  }
}
