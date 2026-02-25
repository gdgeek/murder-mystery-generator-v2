# Design Document: Murder Mystery Generator

## Overview

本系统是一个基于 TypeScript 的剧本杀自动生成系统，采用渲染管线（Rendering Pipeline）架构。系统接收玩家需求输入，经过三个串行的 Pipeline_Stage 生成完整的剧本杀材料包，最终输出标准化 JSON 供下游软件（PDF/图片/视频生成器）消费。

核心设计哲学遵循 Unix 分离原则：Pipeline_Engine 负责管线编排（机制），每个 Pipeline_Stage 负责具体生成逻辑（策略），两者通过 Stage_Interface 解耦。底层 Generation_Framework 封装所有 LLM 调用细节，上层业务逻辑不感知 AI 服务实现。

**Stage 2 是整个架构的核心可替换模块**。不同的 Stage 2 实现代表不同的游戏玩法（GameplayMode），每种玩法有不同的人数限制和游戏机制。当前默认实现为阵营博弈玩法（FACTION_BATTLE，固定4人：3好人+1凶手），保证游戏可玩性是第一优先级。架构设计确保未来可以热插拔其他玩法（如机制玩法、竞速答题、探索玩法等），只需实现 GameplayStageInterface 并注册即可，无需修改管线核心代码。

### 数据流概览

```
PlayerInput
  → Pipeline_Engine
      → Stage1 (并行: Characters + Worldview + Core_Trick)
      → [Plugin Slot 1-2]
      → Review_Gate 1 (Approve / Reject / Override)
      → Stage2 (Game_Structure: Prologue + Act1 + Act2 + Act3 + Epilogue)
      → [Plugin Slot 3-4]
      → Review_Gate 2 (Approve / Reject / Override)
      → Stage3 (并行: DM_Manual + 4×Player_Manual + Clue_Cards)
      → Review_Gate 3 (Approve / Reject / Override)
  → FinalOutput (JSON)
```

---

## Architecture

### 前后端分离架构

系统采用前后端分离部署，目录结构如下：

```
project-root/
├── backend/                   # Node.js + TypeScript，RESTful API 服务
│   ├── src/
│   │   ├── llm/
│   │   ├── framework/
│   │   ├── pipeline/
│   │   ├── stages/
│   │   ├── plugins/
│   │   ├── tricks/
│   │   ├── styles/
│   │   ├── schemas/
│   │   ├── db/
│   │   └── api/               # Express 路由层
│   └── package.json
└── frontend/                  # Vue 3 + TypeScript + Element Plus
    ├── src/
    │   ├── views/
    │   ├── components/
    │   ├── api/               # 前端 API 调用封装
    │   └── stores/            # Pinia 状态管理
    └── package.json
```

### RESTful API 设计

后端暴露以下主要端点，供前端及其他工程调用：

```
# 管线执行
POST   /api/pipeline/run                  # 启动新的管线执行，返回 runId
GET    /api/pipeline/:runId/status        # 查询管线运行状态及当前阶段
GET    /api/pipeline/:runId/output        # 获取管线最终输出（FinalOutput）

# Review Gate 决策
POST   /api/pipeline/:runId/review/:stage # 提交 Review Gate 决策（Approve/Reject/Override）

# 角色 CRUD
GET    /api/characters                    # 查询角色列表（支持 mbti/zodiac/bloodType 过滤）
GET    /api/characters/:characterId       # 获取单个角色详情
POST   /api/characters                    # 创建角色
PUT    /api/characters/:characterId       # 更新角色
DELETE /api/characters/:characterId       # 删除角色
GET    /api/characters/:characterId/experiences  # 获取角色在各剧本中的经历

# 剧本查询
GET    /api/scripts                       # 查询剧本列表（支持 scriptStyle/trickType 过滤）
GET    /api/scripts/:scriptId             # 获取剧本详情（含完整 FinalOutput）
```

请求/响应均使用 JSON，错误响应格式统一为 `{ error: string; code: string }`。

### 系统架构图

```mermaid
graph TB
    subgraph Input
        PI[PlayerInput<br/>Script_Style, Diversity_Seed, Plugin_Config]
    end

    subgraph Generation_Framework
        LC[LLM_Client<br/>多提供商适配]
        GF[Generation_Framework<br/>重试 / 流式 / Schema校验]
        LC --> GF
    end

    subgraph Pipeline_Engine
        CTX[Pipeline_Context<br/>运行时状态 + 中间输出]
        PE[Pipeline_Engine<br/>Stage编排 + Plugin调度]
    end

    subgraph Stage1["Stage 1: 背景内容生成"]
        S1A[Character Generator ×4]
        S1B[Worldview Generator]
        S1C[Core_Trick Selector<br/>← Trick_Library]
        TL[(Trick_Library)]
        UTR[(Used_Trick_Record)]
        S1C --> TL
        S1C --> UTR
    end

    subgraph PluginSlot1["Plugin Slot (Stage1→Stage2)"]
        P1[ContentEnhancement Plugin]
        P2[ConsistencyCheck Plugin]
    end

    subgraph Stage2["Stage 2: 游戏框架生成（可替换玩法引擎 · GameplayMode）"]
        S2F[Stage2Factory<br/>← GameplayMode 路由]
        S2A[Stage2FactionBattle<br/>阵营博弈（当前唯一实现）<br/>GameplayStageInterface]
        S2B[Stage2Mechanism<br/>机制玩法（未来扩展）]
        S2C[Stage2QuizRace<br/>竞速答题（未来扩展）]
        S2D[Stage2Exploration<br/>探索玩法（未来扩展）]
        S2F --> S2A
        S2F -.-> S2B
        S2F -.-> S2C
        S2F -.-> S2D
    end

    subgraph PluginSlot2["Plugin Slot (Stage2→Stage3)"]
        P3[ScriptStyle Injection Plugin]
        P4[DiversityCheck Plugin]
    end

    subgraph Stage3["Stage 3: 剧本物料生成"]
        S3A[DM_Manual Generator]
        S3B[Player_Manual Generator ×4]
        S3C[Clue_Card Generator]
    end

    subgraph Output
        FO[FinalOutput JSON<br/>+ Pipeline Metadata]
    end

    PI --> PE
    PE --> CTX
    GF --> S1A & S1B & S1C
    GF --> S2F
    GF --> S3A & S3B & S3C
    PE --> Stage1
    Stage1 --> PluginSlot1
    PluginSlot1 --> Stage2
    Stage2 --> PluginSlot2
    PluginSlot2 --> Stage3
    Stage3 --> FO
```

### 层次结构

```
┌─────────────────────────────────────────────┐
│              Pipeline_Engine                │  ← 机制层（编排）
│  Stage_Interface × 3  +  Plugin_Interface  │
├──────────────┬──────────────┬──────────────┤
│   Stage 1    │  ★ Stage 2 ★ │   Stage 3    │  ← 策略层（生成逻辑）
│              │ 核心可替换模块│              │     Stage 2 通过 GameplayStageInterface
│              │ GameplayMode │              │     暴露 gameplayConfig，支持玩法热插拔
├──────────────┴──────────────┴──────────────┤
│           Generation_Framework              │  ← 基础设施层
│     LLM_Client  +  Retry  +  Streaming     │
└─────────────────────────────────────────────┘
```

---

## Components and Interfaces

### 目录结构

**后端（`backend/src/`）**

```
backend/src/
├── api/
│   ├── routes/
│   │   ├── pipeline.ts        # 管线执行 & Review Gate 路由
│   │   ├── characters.ts      # 角色 CRUD 路由
│   │   └── scripts.ts         # 剧本查询路由
│   └── server.ts              # Express 应用入口
├── llm/
│   ├── LLMClient.ts
│   └── providers/
│       ├── OpenAIProvider.ts
│       └── AnthropicProvider.ts
├── framework/
│   ├── GenerationFramework.ts
│   └── PromptTemplate.ts
├── pipeline/
│   ├── PipelineEngine.ts
│   ├── PipelineContext.ts
│   ├── StageInterface.ts
│   └── PluginInterface.ts
├── stages/
│   ├── Stage1Background.ts
│   ├── stage2/
│   │   ├── Stage2Factory.ts              # 根据 GameplayMode 选择 Stage 2 实现
│   │   ├── Stage2FactionBattle.ts        # FACTION_BATTLE 模式（当前唯一实现）
│   │   ├── Stage2Mechanism.ts            # MECHANISM 模式（未来扩展，预留接口）
│   │   ├── Stage2QuizRace.ts             # QUIZ_RACE 模式（未来扩展，预留接口）
│   │   └── Stage2Exploration.ts          # EXPLORATION 模式（未来扩展，预留接口）
│   └── Stage3Documents.ts
├── plugins/
│   ├── ContentEnhancementPlugin.ts
│   ├── ConsistencyCheckPlugin.ts
│   ├── WritingStylePlugin.ts
│   └── DiversityCheckPlugin.ts
├── tricks/
│   ├── TrickLibrary.ts
│   └── UsedTrickRecord.ts
├── styles/
│   └── ScriptStyle.ts
├── schemas/
│   ├── stage1.schema.json
│   ├── stage2.schema.json
│   ├── stage3.schema.json
│   └── final-output.schema.json
└── db/
    ├── CharacterRepository.ts
    ├── ScriptRepository.ts
    └── schema.sql
```

**前端（`frontend/src/`）**

```
frontend/src/
├── views/
│   ├── PipelineView.vue       # 管线执行 & 进度展示
│   ├── ReviewGateView.vue     # Review Gate 审阅界面
│   ├── CharactersView.vue     # 角色管理列表
│   └── ScriptsView.vue        # 剧本查询与详情
├── components/
│   ├── CharacterCard.vue
│   ├── StageOutput.vue
│   └── ClueCardList.vue
├── api/
│   ├── pipeline.ts            # 管线 API 调用封装
│   ├── characters.ts          # 角色 API 调用封装
│   └── scripts.ts             # 剧本 API 调用封装
└── stores/
    ├── pipeline.ts            # Pinia：管线运行状态
    └── characters.ts          # Pinia：角色数据缓存
```

### 核心接口定义（TypeScript）

```typescript
// ── LLM 层 ──────────────────────────────────────────────────

interface LLMClient {
  complete(request: LLMRequest): Promise<LLMResponse>;
  stream(request: LLMRequest): AsyncIterable<string>;
}

interface LLMRequest {
  prompt: string;
  model?: string;
  temperature?: number;
  maxTokens?: number;
}

interface LLMResponse {
  content: string;
  usage: { promptTokens: number; completionTokens: number };
}

// ── Generation Framework 层 ──────────────────────────────────

interface GenerationOptions<T> {
  promptTemplate: string;
  variables: Record<string, unknown>;
  outputSchema: JSONSchema;
  maxRetries?: number;          // 默认 3
  streaming?: boolean;
  onChunk?: (chunk: string) => void;
}

interface GenerationFramework {
  generate<T>(options: GenerationOptions<T>): Promise<T>;
}

// ── Pipeline 层 ──────────────────────────────────────────────

interface StageInterface<TInput, TOutput> {
  readonly inputSchema: JSONSchema;
  readonly outputSchema: JSONSchema;
  execute(input: TInput, context: PipelineContext): Promise<TOutput>;
}

// Stage 2 专用接口——可替换玩法引擎必须额外暴露 GameplayModeConfig
interface GameplayStageInterface extends StageInterface<Stage2Input, Stage2Output> {
  readonly gameplayConfig: GameplayModeConfig;
}

interface PluginInterface<T> {
  readonly id: string;
  enabled: boolean;
  process(data: T, context: PipelineContext): Promise<T>;
}

interface PipelineContext {
  scriptStyle: ScriptStyle;
  diversitySeed: string;
  stage1Output?: Stage1Output;
  stage2Output?: Stage2Output;
  stage3Output?: Stage3Output;
  enabledPlugins: string[];
  runtimeConfig: Record<string, unknown>;
  metadata: PipelineMetadata;
  reviewHistory: ReviewRecord[];       // 每个 Review_Gate 的审阅历史
}

interface PipelineMetadata {
  startedAt: string;
  stageTimings: Record<string, number>;
  trickType: TrickType;
  scriptStyle: ScriptStyle;
  diversitySeed: string;
}

interface PipelineEngine {
  // slot 2 接受 GameplayStageInterface，其他 slot 接受通用 StageInterface
  registerStage(slot: 1 | 3, stage: StageInterface<unknown, unknown>): void;
  registerStage(slot: 2, stage: GameplayStageInterface): void;
  registerPlugin(afterStage: 1 | 2, plugin: PluginInterface<unknown>): void;
  enablePlugin(pluginId: string): void;
  disablePlugin(pluginId: string): void;
  configureReviewGate(afterStage: 1 | 2 | 3, mode: ReviewGateMode): void;
  run(input: PlayerInput): Promise<FinalOutput>;
}
```

### Stage 接口契约

```typescript
// Stage 1 输入/输出
interface PlayerInput {
  scriptStyle?: ScriptStyle;
  diversitySeed?: string;
  pluginConfig?: PluginConfig[];
  gameplayMode?: GameplayMode;    // 默认 FACTION_BATTLE
  reuseCharacterIds?: string[];   // 复用已有角色的 ID 列表
}

interface Stage1Output {
  characters: Character[];          // 恰好4个
  worldview: Worldview;
  coreTrick: CoreTrick;
  murdererIndex: number;            // 0-3，指向 characters 数组
}

// Stage 2 输入/输出
interface Stage2Input extends Stage1Output {
  gameplayMode: GameplayMode;    // 由 PipelineEngine 从 PlayerInput 注入，默认 FACTION_BATTLE
}

interface Stage2Output {
  gameStructure: GameStructure;
}

// Stage 3 输入/输出
interface Stage3Input {
  stage1: Stage1Output;
  stage2: Stage2Output;
  // scriptStyle 从 stage1.worldview.scriptStyle 中读取，无需单独传递
}

interface Stage3Output {
  dmManual: DMManual;
  playerManuals: PlayerManual[];    // 恰好4个，与 characters 顺序对应
  clueCards: ClueCard[];
}

// 最终输出
interface FinalOutput {
  characters: Character[];
  worldview: Worldview;
  coreTrick: CoreTrick;
  gameStructure: GameStructure;
  dmManual: DMManual;
  playerManuals: PlayerManual[];
  clueCards: ClueCard[];
  metadata: PipelineMetadata;
}
```

---

## Data Models

### 基础类型

```typescript
enum ScriptStyle {
  DETECTIVE = 'DETECTIVE',   // 正统侦探风格（悬疑）：严密逻辑推理，叙事冷静克制
  DRAMA     = 'DRAMA',       // 戏影侦探风格（搞笑）：幽默搞笑，谐音梗，喜剧反转
  DISCOVER  = 'DISCOVER',    // 寻迹侦探风格（探索）：多分支多结局，隐藏内容，可重玩
  DESTINY   = 'DESTINY',     // 命运侦探风格（浪漫）：命运交织，唯美抒情，情感线索
  DREAM     = 'DREAM',       // 幻梦侦探风格（叙诡）：梦幻叙事，叙述性诡计，真假难辨
  DIMENSION = 'DIMENSION',   // 赛博侦探风格（科幻）：高科技设定，赛博朋克，未来元素
  DEATH     = 'DEATH',       // 幽冥侦探风格（恐怖）：恐怖叙事，民俗/日式/哥特/克苏鲁
}

// ── GameplayMode（玩法模式）──────────────────────────────────
// Stage 2 是整个管线架构中最核心的可替换模块。
// 不同的 GameplayMode 实现代表不同的游戏玩法（阵营博弈、机制玩法、竞速答题、探索等），
// 每种玩法有不同的游戏机制、人数限制和胜负条件。
// 当前默认实现为 FACTION_BATTLE（阵营博弈），架构支持未来热插拔其他玩法。

// 玩法模式枚举——每种模式对应一个 Stage 2 实现
// Stage 2 是整个管线架构中最核心的可替换模块，不同的 GameplayMode 代表不同的游戏玩法。
enum GameplayMode {
  FACTION_BATTLE = 'FACTION_BATTLE',   // 阵营博弈（默认）：好人 vs 凶手，信息碎片化博弈
  // 以下为未来扩展预留，当前不实现
  // MECHANISM = 'MECHANISM',           // 机制玩法：通过游戏机制决定阵营输赢
  // QUIZ_RACE = 'QUIZ_RACE',           // 竞速答题：比赛谁答题快且准确
  // EXPLORATION = 'EXPLORATION',       // 探索玩法：有限探索点数，花费点数打开线索
}

// 玩法配置接口——每种 GameplayMode 的 Stage 2 实现需要声明自己的约束
interface GameplayModeConfig {
  mode: GameplayMode;
  displayName: string;           // 展示名称
  description: string;           // 玩法描述
  minPlayers: number;            // 最少玩家数
  maxPlayers: number;            // 最多玩家数
  defaultPlayerCount: number;    // 默认玩家数
}

// 当前唯一实现：阵营博弈玩法的默认配置
const FACTION_BATTLE_CONFIG: GameplayModeConfig = {
  mode: GameplayMode.FACTION_BATTLE,
  displayName: '阵营博弈',
  description: '好人 vs 凶手，信息碎片化博弈，好人通过信息分享拼凑全貌，凶手通过误导脱罪',
  minPlayers: 4,
  maxPlayers: 4,
  defaultPlayerCount: 4,  // 固定4人（3好人+1凶手）
};
```

type TrickType =
  | 'Locked_Room'
  | 'Alibi_Trick'
  | 'Poison'
  | 'Disguise'
  | 'Psychological_Trick'
  | 'Mechanical_Trick'
  | 'Clock_Trick'
  | 'Double_Trick';

type EndingType = 'Murderer_Escapes' | 'Innocents_Win' | 'Partial_Truth';

type MBTIType =
  | 'INTJ' | 'INTP' | 'ENTJ' | 'ENTP'
  | 'INFJ' | 'INFP' | 'ENFJ' | 'ENFP'
  | 'ISTJ' | 'ISFJ' | 'ESTJ' | 'ESFJ'
  | 'ISTP' | 'ISFP' | 'ESTP' | 'ESFP';
```

### Stage 1 数据模型

```typescript
interface Character {
  id: string;                   // UUID，每次生成唯一标识
  name: string;
  zodiac: string;               // 星座
  bloodType: 'A' | 'B' | 'AB' | 'O';
  personality: string;          // 性格描述
  appearance: string;           // 相貌描述
  mbti: MBTIType;
  // faction、informationFragments、deceptionStrategies 均属于特定剧本上下文，
  // 移至 CharacterExperience（关联表），Character 只保留角色固有属性
}

interface Worldview {
  era: string;                  // 时代背景
  location: string;             // 地点设定
  socialContext: string;        // 社会环境描述
  scriptStyle: ScriptStyle;    // 叙事风格，影响世界观的整体氛围基调
}

interface CoreTrick {
  trickType: TrickType;
  method: string;               // 作案手法
  motive: string;               // 作案动机
  evidenceChain: string[];      // 关键证据链（有序）
}
```

### Stage 2 数据模型

```typescript
interface GameStructure {
  prologue: Prologue;
  act1: Act;
  act2: BranchedAct;
  act3: BranchedAct;
  epilogue: Epilogue;
}

interface Prologue {
  backgroundText: string;       // 世界观与角色背景，仅阅读
}

interface Act {
  actNumber: 1;
  narrative: string;            // 剧情文本
  choiceQuestions: ChoiceQuestion[];  // 至少2道，最后一道为 BranchingQuestion
  actVote: ActVote;
}

interface BranchedAct {
  actNumber: 2 | 3;
  branches: Branch[];           // 至少2个
}

interface Branch {
  branchId: string;
  branchCondition: BranchCondition;
  narrative: string;
  clueDistribution: string[];   // 本幕分发的线索卡 ID 列表
  choiceQuestions: ChoiceQuestion[];  // 至少2道
  actVote: ActVote;
}

interface BranchCondition {
  previousActNumber: 1 | 2;
  requiredVoteResult: string;   // 描述触发此分支所需的投票结果
}

interface ChoiceQuestion {
  id: string;
  questionText: string;
  options: string[];            // 通常4个选项
  correctAnswer: string;        // 正确选项
  explanation: string;          // 答案解析
  isBranchingQuestion: boolean;
  scoreValue: number;           // 通常为1
}

interface ActVote {
  prompt: string;               // 投票提示文本
  isFinalVote: boolean;         // 第三幕为 true
}

interface Epilogue {
  endings: Ending[];
}

interface Ending {
  endingId: string;
  endingType: EndingType;
  triggerPath: string;          // 描述触发此结局的选择路径
  narrativeText: string;        // 结局故事文本
}
```

### Stage 3 数据模型

```typescript
interface DMManual {
  fullTimeline: string;
  prologueText: string;
  allBranches: BranchSummary[];
  allClues: ClueDetail[];
  questionAnswers: QuestionAnswer[];
  finalVoteAnswer: string;      // 凶手角色 ID
  allEndings: Ending[];
  hostingGuide: string;         // 主持流程指引（含分支切换说明）
  scoringRules: string;
  maxScorePerAct: Record<string, number>;
}

interface PlayerManual {
  characterId: string;
  faction: 'Murderer' | 'Innocent';
  backgroundStory: string;
  informationFragments?: string[];   // Innocent 专属
  fullCrimeAccount?: string;         // Murderer 专属
  deceptionStrategies?: string[];    // Murderer 专属
}

interface ClueCard {
  clueId: string;
  name: string;
  description: string;
  belongsToAct: 1 | 2 | 3;
  belongsToBranch?: string;     // 若仅在特定 Branch 出现
}

// 辅助类型
interface BranchSummary {
  actNumber: 2 | 3;
  branchId: string;
  narrative: string;
}

interface ClueDetail {
  clueId: string;
  fullDescription: string;
  relatedCharacters: string[];
}

interface QuestionAnswer {
  questionId: string;
  correctAnswer: string;
  explanation: string;
}
```

### Trick_Library 与 Used_Trick_Record

```typescript
interface TrickLibrary {
  tricks: TrickDefinition[];
}

interface TrickDefinition {
  type: TrickType;
  name: string;
  description: string;
  commonMethods: string[];
}

interface UsedTrickRecord {
  usedTypes: TrickType[];
  lastResetAt?: string;
}
```

### Review Gate 数据模型

```typescript
type ReviewGateMode = 'manual' | 'auto-approve';

type ReviewDecisionType = 'Approve' | 'Reject' | 'Override';

interface ReviewDecision {
  type: ReviewDecisionType;
  rejectionFeedback?: string;    // Reject 时可选填写
  overridePayload?: Record<string, unknown>; // Override 时提供，字段级替换
}

interface ReviewRecord {
  afterStage: 1 | 2 | 3;
  decidedAt: string;             // ISO 8601 时间戳
  decision: ReviewDecisionType;
  rejectionFeedback?: string;
  overridePayload?: Record<string, unknown>;
}

interface ReviewGateResult {
  decision: ReviewDecisionType;
  mergedOutput: unknown;         // Approve/Override 后的最终 Stage 输出
}
```

Review Gate 的执行逻辑：

```
Stage N 执行完成 + 所有 Plugin 执行完成
  → 若 mode = 'auto-approve'：直接 Approve，继续 Stage N+1
  → 若 mode = 'manual'：暂停，等待 ReviewDecision
      → Approve：记录 ReviewRecord，继续 Stage N+1
      → Reject：将 RejectionFeedback 注入 Prompt 上下文，重新执行 Stage N
      → Override：
          1. 用 OverridePayload 字段合并到当前 Stage 输出
          2. 验证合并结果符合 Stage_Interface 输出 Schema
          3. 验证通过 → 记录 ReviewRecord，继续 Stage N+1
          4. 验证失败 → 返回 Schema 校验错误，等待用户修正后重新提交
```

---

## Database Layer

### 数据库表设计

系统使用关系型数据库存储角色、剧本和角色经历三类数据。

```
┌─────────────────────┐       ┌──────────────────────────┐       ┌─────────────────────┐
│   characters        │       │   character_experiences  │       │   scripts           │
├─────────────────────┤       ├──────────────────────────┤       ├─────────────────────┤
│ character_id (PK)   │◄──────│ character_id (FK)        │──────►│ script_id (PK)      │
│ name                │       │ script_id (FK)           │       │ final_output (JSON) │
│ zodiac              │       │ faction                  │       │ script_style        │
│ blood_type          │       │ information_fragments    │       │ trick_type          │
│ personality         │       │ deception_strategies     │       │ diversity_seed      │
│ appearance          │       │ created_at               │       │ created_at          │
│ mbti                │       └──────────────────────────┘       └─────────────────────┘
│ created_at          │
└─────────────────────┘
```

### 表结构定义（TypeScript）

```typescript
// ── characters 表 ────────────────────────────────────────────

interface CharacterRecord {
  characterId: string;          // UUID，主键
  name: string;
  zodiac: string;               // 星座
  bloodType: 'A' | 'B' | 'AB' | 'O';
  personality: string;
  appearance: string;
  mbti: MBTIType;
  createdAt: string;            // ISO 8601
}

// ── scripts 表 ───────────────────────────────────────────────

interface ScriptRecord {
  scriptId: string;             // UUID，主键
  finalOutput: FinalOutput;     // 完整 FinalOutput JSON，存为 JSONB 列
  scriptStyle: ScriptStyle;
  trickType: TrickType;
  diversitySeed: string;
  createdAt: string;            // ISO 8601
}

// ── character_experiences 表（关联表）────────────────────────

interface CharacterExperience {
  experienceId: string;         // UUID，主键
  characterId: string;          // FK → characters.character_id
  scriptId: string;             // FK → scripts.script_id
  faction: 'Murderer' | 'Innocent';
  informationFragments?: string[];  // Innocent 专属
  deceptionStrategies?: string[];   // Murderer 专属
  createdAt: string;            // ISO 8601
}
```

### Repository 接口

```typescript
interface CharacterRepository {
  // 持久化
  save(character: CharacterRecord): Promise<void>;
  saveMany(characters: CharacterRecord[]): Promise<void>;

  // 查询
  findById(characterId: string): Promise<CharacterRecord | null>;
  findByFilter(filter: CharacterFilter): Promise<CharacterRecord[]>;
  findExperiencesByCharacterId(characterId: string): Promise<CharacterExperience[]>;
  findExperiencesByScriptId(scriptId: string): Promise<CharacterExperience[]>;

  // 经历关联
  saveExperience(experience: CharacterExperience): Promise<void>;
  saveExperiences(experiences: CharacterExperience[]): Promise<void>;
}

interface ScriptRepository {
  save(script: ScriptRecord): Promise<void>;
  findById(scriptId: string): Promise<ScriptRecord | null>;
  findByFilter(filter: ScriptFilter): Promise<ScriptRecord[]>;
}

interface CharacterFilter {
  mbti?: MBTIType;
  zodiac?: string;
  bloodType?: 'A' | 'B' | 'AB' | 'O';
  // faction 不在此处过滤：faction 属于 CharacterExperience，
  // 按 faction 筛选角色需通过 JOIN character_experiences 关联查询
}

interface ScriptFilter {
  scriptStyle?: ScriptStyle;
  trickType?: TrickType;
  createdAfter?: string;        // ISO 8601
  createdBefore?: string;       // ISO 8601
}
```

### 持久化时序

```
Stage 1 完成 → Review_Gate 1 Approve/Override
  → CharacterRepository.saveMany(4 × CharacterRecord)

### 持久化时序

```
Stage 1 完成 → Review_Gate 1 Approve/Override
  → CharacterRepository.saveMany(4 × CharacterRecord)

Stage 3 完成 → Review_Gate 3 Approve/Override
  → ScriptRepository.save(ScriptRecord)
  → CharacterRepository.saveExperiences(4 × CharacterExperience)
```

### 角色复用流程

```
PlayerInput.reuseCharacterIds = ['char-uuid-1', 'char-uuid-2']
  → CharacterRepository.findById × 2  （加载已有角色）
  → Stage 1 生成剩余 2 个新角色
  → 合并为 4 个 Character 继续管线
```

---

## Correctness Properties

*A property is a characteristic or behavior that should hold true across all valid executions of a system — essentially, a formal statement about what the system should do. Properties serve as the bridge between human-readable specifications and machine-verifiable correctness guarantees.*

### Review Gate 正确性属性

1. **Override 幂等性**：对同一 Stage 输出连续应用两次相同的 Override_Payload，结果与应用一次相同。即 `merge(merge(output, payload), payload) === merge(output, payload)`。

2. **Schema 不变量**：任何经过 Override 合并后的 Stage 输出，必须仍然满足对应 Stage_Interface 的输出 Schema。即 `validate(merge(output, payload), schema) === true` 是 Override 执行的前置条件。

3. **Reject 重试上下文传递**：Reject 后重新执行的 Stage，其输入与原始输入完全相同，仅 Prompt 上下文中额外附加 Rejection_Feedback。即重试不会引入原始输入以外的数据变更。

4. **审阅历史完整性**：Pipeline_Context 中的 `reviewHistory` 长度等于已通过 Review_Gate 的次数（Approve 或 Override 各计1次，Reject 不计入，因为 Reject 后 Stage 重新执行）。

5. **Auto-approve 等价性**：在 `auto-approve` 模式下，管线的最终输出与所有 Review_Gate 均选择 Approve 的 `manual` 模式输出完全相同。
