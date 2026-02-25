// ============================================================================
// 核心枚举类型 (Core Enums)
// ============================================================================

/**
 * 叙事风格枚举 - 影响 Stage 3 生成的文档文字表达风格
 */
export enum ScriptStyle {
  DETECTIVE = 'DETECTIVE',   // 正统侦探风格（悬疑）：严密逻辑推理，叙事冷静克制
  DRAMA = 'DRAMA',           // 戏影侦探风格（搞笑）：幽默搞笑，谐音梗，喜剧反转
  DISCOVER = 'DISCOVER',     // 寻迹侦探风格（探索）：多分支多结局，隐藏内容，可重玩
  DESTINY = 'DESTINY',       // 命运侦探风格（浪漫）：命运交织，唯美抒情，情感线索
  DREAM = 'DREAM',           // 幻梦侦探风格（叙诡）：梦幻叙事，叙述性诡计，真假难辨
  DIMENSION = 'DIMENSION',   // 赛博侦探风格（科幻）：高科技设定，赛博朋克，未来元素
  DEATH = 'DEATH',           // 幽冥侦探风格（恐怖）：恐怖叙事，民俗/日式/哥特/克苏鲁
}

/**
 * 玩法模式枚举 - Stage 2 是整个管线架构中最核心的可替换模块
 * 不同的 GameplayMode 代表不同的游戏玩法
 */
export enum GameplayMode {
  FACTION_BATTLE = 'FACTION_BATTLE',   // 阵营博弈（默认）：好人 vs 凶手，信息碎片化博弈
  // 以下为未来扩展预留，当前不实现
  // MECHANISM = 'MECHANISM',           // 机制玩法：通过游戏机制决定阵营输赢
  // QUIZ_RACE = 'QUIZ_RACE',           // 竞速答题：比赛谁答题快且准确
  // EXPLORATION = 'EXPLORATION',       // 探索玩法：有限探索点数，花费点数打开线索
}

/**
 * 诡计类型联合类型
 */
export type TrickType =
  | 'Locked_Room'           // 密室杀人
  | 'Alibi_Trick'           // 不在场证明诡计
  | 'Poison'                // 毒杀诡计
  | 'Disguise'              // 伪装诡计
  | 'Psychological_Trick'   // 心理诡计
  | 'Mechanical_Trick'      // 机械/物理诡计
  | 'Clock_Trick'           // 时钟诡计
  | 'Double_Trick';         // 替身诡计

/**
 * 结局类型联合类型
 */
export type EndingType =
  | 'Murderer_Escapes'      // 凶手脱罪
  | 'Innocents_Win'         // 好人胜利
  | 'Partial_Truth';        // 部分真相揭露

/**
 * MBTI 类型联合类型
 */
export type MBTIType =
  | 'INTJ' | 'INTP' | 'ENTJ' | 'ENTP'
  | 'INFJ' | 'INFP' | 'ENFJ' | 'ENFP'
  | 'ISTJ' | 'ISFJ' | 'ESTJ' | 'ESFJ'
  | 'ISTP' | 'ISFP' | 'ESTP' | 'ESFP';

// ============================================================================
// Stage 1 数据模型 (Background Content)
// ============================================================================

/**
 * 角色信息 - 不包含 faction 等剧本相关字段（这些在 CharacterExperience 中）
 */
export interface Character {
  id: string;                   // UUID，每次生成唯一标识
  name: string;
  zodiac: string;               // 星座
  bloodType: 'A' | 'B' | 'AB' | 'O';
  personality: string;          // 性格描述
  appearance: string;           // 相貌描述
  mbti: MBTIType;
}

/**
 * 世界观与故事背景
 */
export interface Worldview {
  era: string;                  // 时代背景
  location: string;             // 地点设定
  socialContext: string;        // 社会环境描述
  scriptStyle: ScriptStyle;     // 叙事风格，影响世界观的整体氛围基调
}

/**
 * 推理核心诡计
 */
export interface CoreTrick {
  trickType: TrickType;
  method: string;               // 作案手法
  motive: string;               // 作案动机
  evidenceChain: string[];      // 关键证据链（有序）
}

// ============================================================================
// Stage 2 数据模型 (Game Structure)
// ============================================================================

/**
 * 游戏架构 - 包含序幕、三幕、终章
 */
export interface GameStructure {
  prologue: Prologue;
  act1: Act;
  act2: BranchedAct;
  act3: BranchedAct;
  epilogue: Epilogue;
}

/**
 * 序幕 - 仅含背景信息文本，不可玩
 */
export interface Prologue {
  backgroundText: string;       // 世界观与角色背景，仅阅读
}

/**
 * 第一幕 - 可玩，无分支
 */
export interface Act {
  actNumber: 1;
  narrative: string;            // 剧情文本
  choiceQuestions: ChoiceQuestion[];  // 至少2道，最后一道为 BranchingQuestion
  actVote: ActVote;
}

/**
 * 分支幕（第二幕或第三幕）
 */
export interface BranchedAct {
  actNumber: 2 | 3;
  branches: Branch[];           // 至少2个
}

/**
 * 分支剧情
 */
export interface Branch {
  branchId: string;
  branchCondition: BranchCondition;
  narrative: string;
  clueDistribution: string[];   // 本幕分发的线索卡 ID 列表
  choiceQuestions: ChoiceQuestion[];  // 至少2道
  actVote: ActVote;
}

/**
 * 分支触发条件
 */
export interface BranchCondition {
  previousActNumber: 1 | 2;
  requiredVoteResult: string;   // 描述触发此分支所需的投票结果
}

/**
 * 选择题
 */
export interface ChoiceQuestion {
  id: string;
  questionText: string;
  options: string[];            // 通常4个选项
  correctAnswer: string;        // 正确选项
  explanation: string;          // 答案解析
  isBranchingQuestion: boolean;
  scoreValue: number;           // 通常为1
}

/**
 * 幕末投票
 */
export interface ActVote {
  prompt: string;               // 投票提示文本
  isFinalVote: boolean;         // 第三幕为 true
}

/**
 * 终章
 */
export interface Epilogue {
  endings: Ending[];
}

/**
 * 结局
 */
export interface Ending {
  endingId: string;
  endingType: EndingType;
  triggerPath: string;          // 描述触发此结局的选择路径
  narrativeText: string;        // 结局故事文本
}

// ============================================================================
// Stage 3 数据模型 (Game Documents)
// ============================================================================

/**
 * DM（主持人）手册
 * 
 * Note: This is a game design tool output, NOT a runtime system.
 * Scoring/voting logic should be handled by the gameplay system that consumes this JSON.
 */
export interface DMManual {
  fullTimeline: string;
  prologueText: string;
  allBranches: BranchSummary[];
  allClues: ClueDetail[];
  questionAnswers: QuestionAnswer[];
  finalVoteAnswer: string;      // 凶手角色 ID
  allEndings: Ending[];
  hostingGuide: string;         // 主持流程指引（含分支切换说明）
  suggestedGameplay?: string;   // 可选的建议玩法说明（不包含具体计分规则）
}

/**
 * 玩家手册
 */
export interface PlayerManual {
  characterId: string;
  faction: 'Murderer' | 'Innocent';
  backgroundStory: string;
  informationFragments?: string[];   // Innocent 专属
  fullCrimeAccount?: string;         // Murderer 专属
  deceptionStrategies?: string[];    // Murderer 专属
}

/**
 * 线索卡
 */
export interface ClueCard {
  clueId: string;
  name: string;
  description: string;
  belongsToAct: 1 | 2 | 3;
  belongsToBranch?: string;     // 若仅在特定 Branch 出现
}

/**
 * 分支摘要（用于 DM 手册）
 */
export interface BranchSummary {
  actNumber: 2 | 3;
  branchId: string;
  narrative: string;
}

/**
 * 线索详情（用于 DM 手册）
 */
export interface ClueDetail {
  clueId: string;
  fullDescription: string;
  relatedCharacters: string[];
}

/**
 * 问题答案（用于 DM 手册）
 */
export interface QuestionAnswer {
  questionId: string;
  correctAnswer: string;
  explanation: string;
}

// ============================================================================
// Pipeline 输入输出接口
// ============================================================================

/**
 * 玩家需求输入
 */
export interface PlayerInput {
  scriptStyle?: ScriptStyle;
  diversitySeed?: string;
  pluginConfig?: PluginConfig[];
  gameplayMode?: GameplayMode;    // 默认 FACTION_BATTLE
  reuseCharacterIds?: string[];   // 复用已有角色的 ID 列表
}

/**
 * 插件配置
 */
export interface PluginConfig {
  pluginId: string;
  enabled: boolean;
  config?: Record<string, unknown>;
}

/**
 * Stage 1 输出
 */
export interface Stage1Output {
  characters: Character[];          // 恰好4个
  worldview: Worldview;
  coreTrick: CoreTrick;
  murdererIndex: number;            // 0-3，指向 characters 数组
}

/**
 * Stage 2 输入
 */
export interface Stage2Input extends Stage1Output {
  gameplayMode: GameplayMode;    // 由 PipelineEngine 从 PlayerInput 注入，默认 FACTION_BATTLE
}

/**
 * Stage 2 输出
 */
export interface Stage2Output {
  gameStructure: GameStructure;
}

/**
 * Stage 3 输入
 */
export interface Stage3Input {
  stage1: Stage1Output;
  stage2: Stage2Output;
  // scriptStyle 从 stage1.worldview.scriptStyle 中读取，无需单独传递
}

/**
 * Stage 3 输出
 */
export interface Stage3Output {
  dmManual: DMManual;
  playerManuals: PlayerManual[];    // 恰好4个，与 characters 顺序对应
  clueCards: ClueCard[];
}

/**
 * 最终输出
 */
export interface FinalOutput {
  characters: Character[];
  worldview: Worldview;
  coreTrick: CoreTrick;
  gameStructure: GameStructure;
  dmManual: DMManual;
  playerManuals: PlayerManual[];
  clueCards: ClueCard[];
  metadata: PipelineMetadata;
}

/**
 * 管线执行元数据
 */
export interface PipelineMetadata {
  startedAt: string;
  stageTimings: Record<string, number>;
  trickType: TrickType;
  scriptStyle: ScriptStyle;
  diversitySeed: string;
}

// ============================================================================
// Review Gate 数据模型
// ============================================================================

/**
 * 审阅关卡模式
 */
export type ReviewGateMode = 'manual' | 'auto-approve';

/**
 * 审阅决策类型
 */
export type ReviewDecisionType = 'Approve' | 'Reject' | 'Override';

/**
 * 审阅决策
 */
export interface ReviewDecision {
  type: ReviewDecisionType;
  rejectionFeedback?: string;    // Reject 时可选填写
  overridePayload?: Record<string, unknown>; // Override 时提供，字段级替换
}

/**
 * 审阅记录
 */
export interface ReviewRecord {
  afterStage: 1 | 2 | 3;
  decidedAt: string;             // ISO 8601 时间戳
  decision: ReviewDecisionType;
  rejectionFeedback?: string;
  overridePayload?: Record<string, unknown>;
}

/**
 * 审阅关卡结果
 */
export interface ReviewGateResult {
  decision: ReviewDecisionType;
  mergedOutput: unknown;         // Approve/Override 后的最终 Stage 输出
}

// ============================================================================
// Gameplay Mode 配置
// ============================================================================

/**
 * 玩法配置接口 - 每种 GameplayMode 的 Stage 2 实现需要声明自己的约束
 */
export interface GameplayModeConfig {
  mode: GameplayMode;
  displayName: string;           // 展示名称
  description: string;           // 玩法描述
  minPlayers: number;            // 最少玩家数
  maxPlayers: number;            // 最多玩家数
  defaultPlayerCount: number;    // 默认玩家数
}

/**
 * 当前唯一实现：阵营博弈玩法的默认配置
 */
export const FACTION_BATTLE_CONFIG: GameplayModeConfig = {
  mode: GameplayMode.FACTION_BATTLE,
  displayName: '阵营博弈',
  description: '好人 vs 凶手，信息碎片化博弈，好人通过信息分享拼凑全貌，凶手通过误导脱罪',
  minPlayers: 4,
  maxPlayers: 4,
  defaultPlayerCount: 4,  // 固定4人（3好人+1凶手）
};

// ============================================================================
// 数据库记录类型
// ============================================================================

/**
 * 角色数据库记录
 */
export interface CharacterRecord {
  characterId: string;          // UUID，主键
  name: string;
  zodiac: string;               // 星座
  bloodType: 'A' | 'B' | 'AB' | 'O';
  personality: string;
  appearance: string;
  mbti: MBTIType;
  createdAt: string;            // ISO 8601
}

/**
 * 剧本数据库记录
 */
export interface ScriptRecord {
  scriptId: string;             // UUID，主键
  finalOutput: FinalOutput;     // 完整 FinalOutput JSON，存为 JSONB 列
  scriptStyle: ScriptStyle;
  trickType: TrickType;
  diversitySeed: string;
  createdAt: string;            // ISO 8601
}

/**
 * 角色经历关联记录（关联表）
 */
export interface CharacterExperience {
  experienceId: string;         // UUID，主键
  characterId: string;          // FK → characters.character_id
  scriptId: string;             // FK → scripts.script_id
  faction: 'Murderer' | 'Innocent';
  informationFragments?: string[];  // Innocent 专属
  deceptionStrategies?: string[];   // Murderer 专属
  createdAt: string;            // ISO 8601
}
