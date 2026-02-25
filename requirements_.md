# Requirements Document

## Introduction

本项目是一个基于 TypeScript 的剧本杀自动生成系统，采用渲染管线（Rendering Pipeline）架构，将生成过程分为三个可替换的 Pipeline_Stage，并支持在 Stage 之间插入零个或多个 Pipeline_Plugin：

```
玩家需求输入
  → Stage 1: 背景内容生成（角色、故事、核心诡计）
  → [可插入 Pipeline_Plugin，例如：内容增强、一致性检查]
  → Stage 2: 游戏框架生成（可玩性、博弈、玩法）
  → [可插入 Pipeline_Plugin，例如：风格注入、多样性检查]
  → Stage 3: 剧本物料生成（文笔风格 + 线索卡片等）
  → 最终输出：JSON 格式，交给下游软件生成 PDF/图片/视频
```

系统遵循 Unix 分离原则：Pipeline_Engine 负责管线编排（机制），每个 Pipeline_Stage 负责具体生成逻辑（策略），两者通过标准化 Stage_Interface 解耦。新增 Stage 实现通过扩展接口完成，不修改管线核心（SOLID OCP）。

底层由 Generation_Framework 封装 LLM 大模型调用，提供重试、流式输出、结构化输出等通用能力，供各 Stage 调用。

核心玩法参考狼人杀阵营博弈：3名好人（信息碎片化）+ 1名凶手（信息完整），好人必须通过信息分享拼凑全貌，前期竞速答题，后期博弈推凶。每一幕中玩家的选择会影响后续幕的剧情走向，最终形成多分支多结局。

---

## Glossary

- **LLM_Client**: 底层 LLM 大模型调用客户端，负责向 AI 服务发送请求并返回文本
- **Generation_Framework**: 底层通用文本生成框架，封装 LLM_Client，提供重试、流式输出、结构化输出等能力
- **Pipeline_Engine**: 管线引擎，负责编排 Pipeline_Stage 的执行顺序、并行逻辑，以及在 Stage 之间调度 Pipeline_Plugin；替代原 Workflow_Engine 概念
- **Workflow_Engine**: 上层工作流引擎，编排三个生成阶段的执行顺序与并行逻辑（已由 Pipeline_Engine 扩展替代，保留向后兼容）
- **Pipeline_Stage**: 管线中的一个可替换生成模块，通过 Stage_Interface 与管线通信；当前定义三个 Stage：Stage 1（背景内容）、Stage 2（游戏框架）、Stage 3（剧本物料）
- **Stage_Interface**: Pipeline_Stage 的标准化接口契约，定义 Stage 的输入 JSON Schema、输出 JSON Schema 和执行方法签名；所有 Stage 实现必须遵循此接口
- **Pipeline_Plugin**: 可插入任意两个 Stage 之间的处理模块，接收上一 Stage 的 JSON 输出，处理后输出同结构或增强结构的 JSON 传给下一 Stage；插件是可选的，可被独立启用或禁用
- **Pipeline_Context**: 管线执行上下文，在整个管线生命周期内传递，包含各 Stage 的中间输出、已启用的插件列表、运行时配置（如 Script_Style、Diversity_Seed）等信息
- **Script_Style**: 叙事风格参数（原 Writing_Style 更名），影响 Stage 3 生成的 DM_Manual、Player_Manual、Clue_Card 的文字表达风格；现更名为 Script_Style，预定义七种风格：DETECTIVE（正统侦探/悬疑）、DRAMA（戏影侦探/搞笑）、DISCOVER（寻迹侦探/探索）、DESTINY（命运侦探/浪漫）、DREAM（幻梦侦探/叙诡）、DIMENSION（赛博侦探/科幻）、DEATH（幽冥侦探/恐怖）；不影响核心剧情逻辑
- **Phase**: 工作流中的一个生成阶段（Phase 1、Phase 2、Phase 3），与 Pipeline_Stage 对应
- **GameplayMode**: 玩法模式，定义 Stage 2 的游戏玩法类型。Stage 2 是整个管线架构中最核心的可替换模块，不同的 GameplayMode 代表不同的游戏玩法（阵营博弈、机制玩法、竞速答题、探索等）。当前默认且唯一实现为 FACTION_BATTLE（阵营博弈），架构支持未来热插拔其他玩法
- **GameplayConfig（GameplayModeConfig）**: 玩法配置接口，每种 GameplayMode 的 Stage 2 实现必须声明的约束信息，包含玩法模式（mode）、人数限制（minPlayers/maxPlayers）、默认人数（defaultPlayerCount）和玩法描述（description）；Pipeline_Engine 通过此配置验证玩家人数等约束
- **Character**: 角色信息，包含星座、血型、性格、相貌、MBTI 等属性
- **Worldview**: 世界观与故事背景，描述故事发生的时代、地点、社会背景
- **Core_Trick**: 推理核心诡计，描述案件的作案手法、动机与关键证据链
- **Game_Structure**: 游戏架构，包含序幕（Prologue）、第一幕、第二幕、第三幕、终章（Epilogue）五个部分；其中 Prologue 和 Epilogue 不可玩，仅第一幕至第三幕为可玩 Act；第二幕和第三幕各有多个 Branch 版本，由玩家在前一幕的 Branching_Question 投票结果决定进入哪个分支
- **Prologue**: 序幕，游戏开始前展示的世界观与角色背景信息，玩家仅阅读，无任何互动操作，用于建立故事背景认知
- **Epilogue**: 终章，游戏结束后展示的结果页面，呈现凶手揭晓、真相复盘、各玩家得分等结局信息，不含可玩内容；根据玩家在三幕中的整体选择路径，对应不同的 Ending 版本
- **Act**: 游戏中的可玩一幕（第一幕、第二幕、第三幕），每幕包含若干 Choice_Question（答对计入 Score）和幕末一次 Act_Vote（投票指认凶手，不计分但影响剧情走向）；第三幕的幕末 Act_Vote 同时作为 Final_Vote
- **Act_Vote**: 幕末投凶手投票，每幕结束时进行一次，玩家投票指认当前认为的凶手；不计入 Score，但投票结果作为 Branch_Condition 影响下一幕的剧情走向（第三幕的 Act_Vote 即为 Final_Vote）
- **Branch**: 分支剧情，同一幕（第二幕或第三幕）的不同版本，由前一幕的玩家投票结果决定激活哪个分支；每个 Branch 包含独立的剧情文本、线索分发和 Choice_Question
- **Branch_Condition**: 分支触发条件，描述前一幕中哪种投票结果会导致进入对应的 Branch
- **Ending**: 结局，游戏最终呈现的故事收尾，由玩家在三幕中的整体选择路径决定；同一个 Game_Structure 包含若干个不同的 Ending
- **Faction**: 阵营，分为好人阵营（3人）和凶手阵营（1人）
- **Information_Fragment**: 信息碎片，好人玩家持有的部分线索，单独无法锁定凶手
- **Choice_Question**: 选择题，玩家在第一幕至第三幕中回答的推理题目，答对计入个人分数；部分 Choice_Question 的投票结果同时作为 Branch_Condition 影响后续幕的剧情走向
- **Branching_Question**: 分支选择题，Choice_Question 的一种特殊类型，该题的多数投票结果将作为 Branch_Condition 决定下一幕进入哪个 Branch
- **Final_Vote**: 最终投凶手投票，位于第三幕的最后一题，玩家投票选出认为是凶手的角色
- **DM_Manual**: DM（主持人）手册，包含完整剧情（含所有 Branch 版本）、所有线索、答案和主持流程
- **Player_Manual**: 玩家手册，每位玩家独立持有，包含该角色的背景故事和信息碎片
- **Clue_Card**: 线索卡，游戏中分发给玩家的物证或情报卡片，部分线索卡与特定 Branch 绑定
- **Score**: 个人分数，玩家在第一幕至第三幕答对 Choice_Question 所累积的分数
- **Murderer**: 凶手角色，持有完整信息，目标是通过误导好人脱罪
- **Innocent**: 好人角色，持有信息碎片，目标是通过信息分享锁定凶手
- **Trick_Library**: 推理诡计知识库，包含系统预定义的诡计类型集合（密室杀人、不在场证明诡计、毒杀诡计、伪装诡计、心理诡计、机械/物理诡计、时钟诡计、替身诡计等），用于生成 Core_Trick 时参考，避免重复使用相同诡计类型
- **Trick_Type**: 诡计类型，Trick_Library 中的一个具体诡计分类，每次生成时系统从中选择一种作为 Core_Trick 的核心手法
- **Used_Trick_Record**: 已使用诡计记录，系统维护的历史生成记录，标记哪些 Trick_Type 已被使用，用于多样性约束
- **Diversity_Seed**: 多样性种子，生成时传入的随机参数，用于引导 LLM_Client 在角色、世界观、诡计等维度产生差异化输出
- **Ending_Type**: 结局类型，预定义的三种基础结局方向：凶手脱罪（Murderer_Escapes）、好人胜利（Innocents_Win）、部分真相揭露（Partial_Truth）；每个 Ending 必须归属其中一种类型
- **Review_Gate**: 审阅关卡，位于每个 Pipeline_Stage 完成后（插件执行完毕后），暂停管线执行，等待用户的审阅决策
- **Review_Decision**: 审阅决策，用户在 Review_Gate 处做出的选择：Approve（通过，继续下一 Stage）、Reject（打回，重新生成当前 Stage）、Override（手动覆盖，用户提供修改后的内容替换当前输出）
- **Override_Payload**: 覆盖内容，用户在 Override 决策时提供的 JSON 数据，用于替换当前 Stage 输出中的指定字段；必须符合对应 Stage_Interface 的输出 Schema
- **Rejection_Feedback**: 打回反馈，用户在 Reject 决策时可选填写的文字说明，描述不满意的原因，作为重新生成时的额外 Prompt 上下文
- **Character_Record**: 数据库中持久化存储的角色记录，包含角色的全部属性（星座、血型、性格、相貌、MBTI 等），可跨剧本复用
- **Script_Record**: 数据库中持久化存储的剧本完整体记录，包含完整的 FinalOutput JSON 内容
- **Character_Experience**: 角色经历关联记录，连接 Character_Record 和 Script_Record 的关联表记录，描述该角色在特定剧本中的身份（Murderer 或 Innocent）、持有的信息碎片或误导策略，作为该角色的一段游戏经历
- **Character_Repository**: 角色数据库仓库，提供角色的增删改查接口，支持按属性筛选和复用已有角色
- **Script_Repository**: 剧本数据库仓库，提供剧本的增删改查接口

---

## Requirements

### Requirement 1: 底层 LLM 通用生成框架

**User Story:** As a 开发者, I want 一个封装 LLM 调用的通用框架, so that 上层工作流可以专注于业务逻辑而无需关心 AI 服务细节

#### Acceptance Criteria

1. THE Generation_Framework SHALL 接受结构化的 Prompt 模板和变量，生成最终请求文本后调用 LLM_Client
2. WHEN LLM_Client 返回响应时，THE Generation_Framework SHALL 将原始文本解析为调用方指定的结构化数据类型
3. WHEN LLM_Client 调用失败时，THE Generation_Framework SHALL 按照配置的重试次数（默认3次）进行重试，并在所有重试耗尽后返回错误信息
4. THE Generation_Framework SHALL 支持流式输出模式，在 LLM_Client 返回数据块时逐步向调用方传递内容
5. WHERE 调用方指定 JSON Schema 时，THE Generation_Framework SHALL 验证 LLM_Client 返回的内容是否符合该 Schema，不符合时触发重试

---

### Requirement 2: 管线引擎（Pipeline Engine）

**User Story:** As a 开发者, I want 一个可编排多 Stage 生成任务的管线引擎，支持 Stage 替换和插件插入, so that 剧本杀生成的三个 Stage 能够按正确顺序执行，并在可并行时提升效率，同时允许灵活扩展

#### Acceptance Criteria

1. THE Pipeline_Engine SHALL 按照 Stage 1 → Stage 2 → Stage 3 的顺序依次执行三个 Pipeline_Stage
2. WHEN Stage 1 中的多个生成任务（角色、世界观、核心诡计）无数据依赖时，THE Pipeline_Engine SHALL 并行执行这些任务
3. WHEN Stage 3 中的多个文档生成任务无数据依赖时，THE Pipeline_Engine SHALL 并行执行这些任务
4. WHEN 某个 Stage 内的任意任务失败时，THE Pipeline_Engine SHALL 终止当前 Stage 的执行并返回包含失败任务标识的错误信息
5. THE Pipeline_Engine SHALL 将每个已完成 Stage 的输出结果传递给下一个 Stage 作为输入上下文
6. WHEN 整个管线执行完成时，THE Pipeline_Engine SHALL 返回包含所有三个 Stage 输出的聚合 JSON 结果对象
7. THE Pipeline_Engine SHALL 支持在任意两个 Stage 之间注册零个或多个 Pipeline_Plugin，并在对应 Stage 完成后按注册顺序依次调用已启用的插件
8. WHEN 替换某个 Pipeline_Stage 的实现时，THE Pipeline_Engine SHALL 验证新实现符合 Stage_Interface 定义的输入/输出 JSON Schema，验证通过后方可执行
9. THE Pipeline_Engine SHALL 维护 Pipeline_Context，在整个管线生命周期内传递运行时配置和各 Stage 的中间输出

---

### Requirement 3: Phase 1 — 并行生成基础要素

**User Story:** As a 剧本杀创作者, I want 系统并行生成角色、世界观和核心诡计, so that 快速获得剧本的基础构成要素

#### Acceptance Criteria

1. WHEN Phase 1 启动时，THE Workflow_Engine SHALL 并行触发角色生成、世界观生成、核心诡计生成三个任务
2. THE Generation_Framework SHALL 生成恰好4个 Character，每个 Character 包含星座、血型、性格描述、相貌描述、MBTI 类型五个属性
3. THE Generation_Framework SHALL 生成一个 Worldview，包含故事发生的时代背景、地点设定和社会环境描述
4. THE Generation_Framework SHALL 生成一个 Core_Trick，包含作案手法、作案动机和关键证据链描述
5. WHEN 4个 Character 生成完成时，THE Workflow_Engine SHALL 从中指定恰好1个 Character 为 Murderer，其余3个为 Innocent
6. IF 任意生成任务返回的内容不符合预定义 Schema 时，THEN THE Generation_Framework SHALL 重新请求 LLM_Client 生成，最多重试3次
---

### Requirement 4: Phase 2 — 生成游戏架构（阵营博弈玩法）

**User Story:** As a 剧本杀创作者, I want 基于基础要素生成完整的游戏架构, so that 游戏具有清晰的叙事结构、阵营博弈玩法和多分支多结局。Stage 2 是整个管线架构中最核心的可替换模块，当前默认实现为阵营博弈玩法（FACTION_BATTLE），未来可通过实现 GameplayStageInterface 热插拔其他玩法（如机制玩法、竞速答题、探索玩法等），不同玩法有不同的人数限制和游戏机制。

#### Acceptance Criteria

1. WHEN Phase 2 启动时，THE Pipeline_Engine SHALL 将 Phase 1 的全部输出（4个 Character、Worldview、Core_Trick）以及 PlayerInput 中的 gameplayMode（默认 FACTION_BATTLE）作为上下文传入
2. THE Generation_Framework SHALL 生成一个 Game_Structure，严格包含以下五个部分，按顺序排列：
   - Prologue（序章）：仅含背景信息文本，不可玩，玩家无法互动
   - 第一幕（Act 1）：可玩，包含若干 Choice_Question 和幕末投票
   - 第二幕（Act 2）：可玩，含多个 Branch 版本，由第一幕 Branching_Question 结果决定进入哪个 Branch
   - 第三幕（Act 3）：可玩，含多个 Branch 版本，由第二幕 Branching_Question 结果决定进入哪个 Branch
   - Epilogue（终章）：不可玩，仅含各 Ending 的结果展示描述，根据玩家整体选择路径呈现对应 Ending
3. THE Generation_Framework SHALL 在第一幕中生成至少2道 Choice_Question（推理选择题，答对计入 Score），其中最后一道为 Branching_Question，其多数投票结果作为 Branch_Condition 决定第二幕进入哪个 Branch
4. THE Generation_Framework SHALL 为第二幕生成至少2个 Branch，每个 Branch 包含独立的剧情文本、线索分发和至少2道 Choice_Question（推理选择题，答对计入 Score），并包含至少1道 Branching_Question 用于决定第三幕的 Branch
5. THE Generation_Framework SHALL 为第三幕生成至少2个 Branch，每个 Branch 包含独立的剧情文本、线索分发和至少2道 Choice_Question（推理选择题，答对计入 Score），最后一题为 Final_Vote（投凶手投票，不计入 Score）
6. THE Generation_Framework SHALL 为每条可能的选择路径（第一幕 Branching_Question 结果 × 第二幕 Branching_Question 结果）生成对应的 Ending，每个 Ending 必须归属一种 Ending_Type，且三种 Ending_Type（Murderer_Escapes、Innocents_Win、Partial_Truth）在所有 Ending 中均至少出现一次
7. THE Generation_Framework SHALL 为每个 Innocent 分配 Information_Fragment，使得任意单个 Innocent 持有的 Information_Fragment 不足以独立锁定 Murderer
8. THE Generation_Framework SHALL 确保当所有3个 Innocent 的 Information_Fragment 合并后，可以唯一锁定 Murderer
9. THE Generation_Framework SHALL 为 Murderer 生成误导性信息策略，描述凶手在各幕各 Branch 中可用于混淆好人判断的话术方向
10. WHEN Game_Structure 生成完成时，THE Generation_Framework SHALL 验证所有 Branch 的剧情内容与 Core_Trick 保持逻辑一致性

---

### Requirement 5: Phase 3 — 并行生成游戏文档

**User Story:** As a 剧本杀创作者, I want 系统并行生成所有游戏文档, so that 快速获得可直接用于游戏的完整材料包

#### Acceptance Criteria

1. WHEN Phase 3 启动时，THE Workflow_Engine SHALL 将 Phase 1 和 Phase 2 的全部输出作为上下文传入
2. THE Workflow_Engine SHALL 并行生成以下文档：DM_Manual、4份独立的 Player_Manual（每个 Character 各一份）、Clue_Card 集合
3. THE Generation_Framework SHALL 生成 DM_Manual，包含完整剧情时间线、Prologue 背景文本、所有 Branch 的完整剧情版本、所有线索的完整版本、每道 Choice_Question 的答案解析、Final_Vote 的正确答案、所有 Ending 的完整文本、以及主持流程指引（含分支切换说明）
4. THE Generation_Framework SHALL 为每个 Innocent 生成独立的 Player_Manual，仅包含该角色的背景故事和对应的 Information_Fragment，不包含其他角色的 Information_Fragment
5. THE Generation_Framework SHALL 为 Murderer 生成独立的 Player_Manual，包含完整的作案经过、所有线索的完整版本和各 Branch 对应的误导策略
6. THE Generation_Framework SHALL 生成 Clue_Card 集合，每张 Clue_Card 包含线索名称、线索描述、所属 Act（仅限第一幕至第三幕）以及所属 Branch（若该线索仅在特定 Branch 中出现）
7. IF 某份 Player_Manual 的内容包含其他角色的 Information_Fragment 时，THEN THE Generation_Framework SHALL 标记该文档为无效并重新生成

---

### Requirement 6: 计分系统

**User Story:** As a 玩家, I want 答对选择题时获得积分, so that 游戏具有竞速答题的激励机制

#### Acceptance Criteria

1. WHEN 一个 Innocent 正确回答一道 Choice_Question 时，THE Score 系统 SHALL 为该玩家增加1分
2. WHEN 一个 Innocent 错误回答一道 Choice_Question 时，THE Score 系统 SHALL 不改变该玩家的分数
3. THE Generation_Framework SHALL 在 DM_Manual 中包含计分规则说明和各 Act 各 Branch 的满分值

---

### Requirement 7: 内容一致性校验

**User Story:** As a 剧本杀创作者, I want 生成的所有内容保持逻辑一致, so that 玩家不会遇到前后矛盾的剧情

#### Acceptance Criteria

1. THE Generation_Framework SHALL 确保所有 Player_Manual 中描述的同一事件与 DM_Manual 中的记录保持一致
2. THE Generation_Framework SHALL 确保 Clue_Card 中的线索内容与 DM_Manual 中对应线索的完整版本在事实上不矛盾
3. WHEN 内容一致性校验失败时，THE Generation_Framework SHALL 记录不一致的具体位置并触发对应文档的重新生成
4. THE Generation_Framework SHALL 确保 Core_Trick 中描述的作案手法在 Game_Structure 的各 Act 各 Branch 中有对应的线索铺垫
5. THE Generation_Framework SHALL 确保同一 Act 的不同 Branch 之间，已在前序幕中公开的线索内容保持一致，不出现事实矛盾
6. THE Generation_Framework SHALL 确保每个 Ending 的故事收尾与对应选择路径中各 Branch 的剧情走向保持因果逻辑一致
---

### Requirement 8: 多分支剧情生成

**User Story:** As a 剧本杀创作者, I want 系统根据玩家选择生成多条剧情分支和多种结局, so that 游戏具有重玩价值和沉浸感

#### Acceptance Criteria

1. THE Generation_Framework SHALL 为每个 Branch 生成独立的剧情文本，确保不同 Branch 在故事走向上有实质性差异，而非仅改变表述措辞
2. THE Generation_Framework SHALL 确保每个 Branch 内的 Choice_Question 与该 Branch 的剧情内容相关，不出现与当前分支剧情无关的题目
3. THE Generation_Framework SHALL 为每个 Branch 生成对应的 Branch_Condition，明确描述触发该分支所需的前一幕投票结果
4. WHEN 所有 Branch 生成完成时，THE Generation_Framework SHALL 验证每个可能的 Branch_Condition 恰好对应一个且仅一个 Branch，不存在条件重叠或条件缺失
5. THE Generation_Framework SHALL 确保无论玩家进入哪条分支路径，Final_Vote 的正确答案（凶手身份）保持不变
6. THE Generation_Framework SHALL 生成至少3个在故事收尾上有实质性差异的 Ending，分别对应以下三种 Ending_Type：凶手脱罪（Murderer_Escapes）、好人胜利（Innocents_Win）、部分真相揭露（Partial_Truth）；差异体现在凶手的命运、好人的结局或案件的社会影响等维度

---

### Requirement 9: 推理诡计知识库与多样性保障

**User Story:** As a 剧本杀创作者, I want 系统从预定义诡计库中选择核心诡计并避免重复, so that 每次生成的剧本在诡计类型、角色设定和世界观上具有足够的多样性

#### Acceptance Criteria

1. THE Generation_Framework SHALL 维护一个 Trick_Library，包含以下至少8种 Trick_Type：密室杀人（Locked_Room）、不在场证明诡计（Alibi_Trick）、毒杀诡计（Poison）、伪装诡计（Disguise）、心理诡计（Psychological_Trick）、机械/物理诡计（Mechanical_Trick）、时钟诡计（Clock_Trick）、替身诡计（Double_Trick）
2. WHEN Phase 1 生成 Core_Trick 时，THE Generation_Framework SHALL 从 Trick_Library 中选择一种 Trick_Type，并将选定的 Trick_Type 记录到 Used_Trick_Record
3. WHERE Used_Trick_Record 中存在已使用的 Trick_Type 时，THE Generation_Framework SHALL 优先选择未使用的 Trick_Type 生成 Core_Trick
4. IF Trick_Library 中所有 Trick_Type 均已出现在 Used_Trick_Record 中，THEN THE Generation_Framework SHALL 重置 Used_Trick_Record 并重新从完整 Trick_Library 中选择
5. THE Generation_Framework SHALL 在生成 Character 时接受 Diversity_Seed 参数，引导 LLM_Client 在角色姓名、职业、性格组合上产生与历史生成记录不同的输出
6. THE Generation_Framework SHALL 在生成 Worldview 时接受 Diversity_Seed 参数，引导 LLM_Client 在时代背景、地点设定上产生与历史生成记录不同的输出
7. WHEN 生成完成时，THE Generation_Framework SHALL 在输出结果中包含本次使用的 Trick_Type 和 Diversity_Seed，供调用方记录和追踪

---

### Requirement 10: 管线 Stage 模块化

**User Story:** As a 开发者, I want 每个 Pipeline_Stage 是独立的可替换模块，通过标准接口通信, so that 可以在不影响其他 Stage 的情况下替换某个 Stage 的实现（例如换用不同的 LLM 策略或生成算法）

#### Acceptance Criteria

1. THE Pipeline_Engine SHALL 通过 Stage_Interface 与每个 Pipeline_Stage 交互，不依赖任何具体 Stage 实现的内部细节
2. THE Stage_Interface SHALL 定义每个 Stage 的输入 JSON Schema、输出 JSON Schema 和执行方法签名，所有 Stage 实现必须遵循此契约
3. WHEN 注册一个新的 Pipeline_Stage 实现时，THE Pipeline_Engine SHALL 验证该实现的输入/输出 JSON Schema 与 Stage_Interface 定义一致，不一致时拒绝注册并返回错误
4. THE Pipeline_Engine SHALL 支持在运行时通过配置替换任意 Stage 的实现，替换后下一次管线执行即使用新实现
5. THE Generation_Framework SHALL 为每个 Stage 的中间输出生成符合对应 Stage_Interface 输出 Schema 的 JSON，供调试和插件处理使用
6. WHERE 新增 Pipeline_Stage 实现时，THE Pipeline_Engine SHALL 无需修改管线核心代码，仅通过实现 Stage_Interface 并注册即可扩展
7. Stage 2 作为整个管线架构中最核心的可替换模块，THE Pipeline_Engine SHALL 要求 Stage 2 的实现额外遵循 GameplayStageInterface（扩展自 StageInterface），暴露 gameplayConfig 属性（包含 GameplayMode、人数限制 minPlayers/maxPlayers、玩法描述等）
8. WHEN 注册 Stage 2 实现时，THE Pipeline_Engine SHALL 读取其 gameplayConfig 中的人数限制（minPlayers/maxPlayers），并在管线启动时验证实际玩家人数是否在该范围内，不满足时拒绝执行并返回错误
9. WHEN PlayerInput 中指定 gameplayMode 时，THE Pipeline_Engine SHALL 将该 gameplayMode 传递给 Stage 2 的输入上下文；WHERE gameplayMode 未指定时，默认使用 FACTION_BATTLE
---

### Requirement 11: 过程插件（Pipeline Plugin）系统

**User Story:** As a 开发者, I want 在任意两个 Stage 之间插入可选的处理插件, so that 可以在不修改 Stage 实现的情况下增强、校验或转换 Stage 的输出内容

#### Acceptance Criteria

1. THE Pipeline_Engine SHALL 支持在 Stage 1 与 Stage 2 之间、Stage 2 与 Stage 3 之间各自注册零个或多个 Pipeline_Plugin
2. WHEN 一个 Stage 执行完成时，THE Pipeline_Engine SHALL 按注册顺序依次调用该 Stage 之后已启用的所有 Pipeline_Plugin，每个插件接收上一步的 JSON 输出并返回处理后的 JSON
3. THE Pipeline_Plugin SHALL 接收上一 Stage（或上一插件）的 JSON 输出，处理后输出同结构或增强结构的 JSON，传给下一插件或下一 Stage
4. WHEN 管线中没有注册任何 Pipeline_Plugin 时，THE Pipeline_Engine SHALL 正常执行，直接将 Stage 输出传递给下一 Stage
5. THE Pipeline_Engine SHALL 支持对每个已注册的 Pipeline_Plugin 独立执行启用或禁用操作，禁用的插件在管线执行时被跳过，不影响其他插件和 Stage
6. IF 一个 Pipeline_Plugin 执行失败时，THEN THE Pipeline_Engine SHALL 记录失败的插件标识和错误信息，并终止当前管线执行
7. THE Pipeline_Engine SHALL 支持以下典型插件类型的注册和执行：内容增强插件（丰富角色或世界观细节）、风格注入插件（注入 Script_Style）、一致性检查插件（验证内容逻辑一致性）、多样性检查插件（检测与历史生成内容的相似度）

---

### Requirement 12: 叙事风格（Script Style）

**User Story:** As a 剧本杀创作者, I want 在生成剧本物料时指定叙事风格, so that 生成的文档在保持核心剧情不变的前提下呈现不同的文字表达风格

#### Acceptance Criteria

1. THE Pipeline_Engine SHALL 在 Stage 3 执行时从 Pipeline_Context 中读取 Script_Style 参数，并将其传入 Stage 3 的生成任务
2. THE Generation_Framework SHALL 支持以下七种预定义 ScriptStyle：
   - DETECTIVE（正统侦探/悬疑）：严密逻辑推理，叙事冷静克制，注重证据链和推理过程
   - DRAMA（戏影侦探/搞笑）：幽默搞笑基调，谐音梗、无厘头桥段和喜剧反转，角色性格夸张滑稽
   - DISCOVER（寻迹侦探/探索）：多分支多结局架构，大量隐藏内容，鼓励主动探索，注重可重玩性
   - DESTINY（命运侦探/浪漫）：命运交织与浪漫情感基调，叙事唯美抒情，情感线与线索交织
   - DREAM（幻梦侦探/叙诡）：梦幻叙事手法，真实与幻想交替，叙述性诡计，真假难辨
   - DIMENSION（赛博侦探/科幻）：高科技设定，赛博朋克或太空歌剧美学，未来科技元素
   - DEATH（幽冥侦探/恐怖）：恐怖叙事，可融合民俗恐怖、日式恐怖、哥特式恐怖、克苏鲁恐怖等子类型
3. WHEN Script_Style 参数被指定时，THE Generation_Framework SHALL 将该风格应用于 DM_Manual、Player_Manual 和 Clue_Card 的文字表达，包括叙述语气、词汇选择和段落风格
4. THE Generation_Framework SHALL 确保 Script_Style 仅影响文字表达风格，不改变 Core_Trick、Game_Structure、Branch_Condition、Choice_Question 答案等核心剧情逻辑
5. WHERE Script_Style 参数未指定时，THE Generation_Framework SHALL 使用 DETECTIVE（正统侦探/悬疑）作为默认风格
6. THE Pipeline_Engine SHALL 支持通过风格注入插件（Script_Style 注入类型的 Pipeline_Plugin）在 Stage 2 与 Stage 3 之间将 Script_Style 写入 Pipeline_Context

---

### Requirement 13: JSON 输出规范

**User Story:** As a 下游软件开发者, I want 系统输出标准化的 JSON 格式，并公开 JSON Schema, so that 可以基于该输出构建 PDF/图片/视频生成器等下游工具

#### Acceptance Criteria

1. WHEN 整个管线执行完成时，THE Pipeline_Engine SHALL 输出一个符合公开 JSON Schema 的最终 JSON 对象，包含所有生成内容：Character 列表、Worldview、Core_Trick、Game_Structure（含所有 Branch 和 Ending）、DM_Manual、所有 Player_Manual、Clue_Card 集合
2. THE Pipeline_Engine SHALL 为每个 Pipeline_Stage 的中间输出生成独立的 JSON 对象，结构符合对应 Stage_Interface 的输出 Schema，供调试和插件处理使用
3. THE Stage_Interface SHALL 对外公开每个 Stage 的输入/输出 JSON Schema 定义，供下游软件和插件开发者参考
4. THE Generation_Framework SHALL 在生成每个内容单元时验证输出是否符合对应的 JSON Schema，不符合时触发重试
5. IF 最终 JSON 输出不符合公开 JSON Schema 时，THEN THE Pipeline_Engine SHALL 返回包含具体校验错误位置的错误信息，不输出不合规的 JSON
6. THE Pipeline_Engine SHALL 在最终 JSON 输出中包含管线执行元数据：使用的 Script_Style、Trick_Type、Diversity_Seed、各 Stage 执行耗时，供调用方记录和追踪
---

### Requirement 14: 人工审阅与干预

**User Story:** As a 剧本杀创作者, I want 在每个生成阶段完成后审阅内容并决定是否通过、打回或手动修改, so that 最终生成的剧本完全符合我的创作意图，而不是被动接受系统的全部输出

#### Acceptance Criteria

1. THE Pipeline_Engine SHALL 在每个 Pipeline_Stage（及其后续插件）执行完成后暂停，进入 Review_Gate 状态，等待用户的 Review_Decision
2. WHEN 用户做出 Approve 决策时，THE Pipeline_Engine SHALL 继续执行下一个 Pipeline_Stage
3. WHEN 用户做出 Reject 决策时，THE Pipeline_Engine SHALL 以当前 Stage 的原始输入重新执行该 Stage，并将 Rejection_Feedback（若有）附加到该 Stage 的 Prompt 上下文中
4. WHEN 用户做出 Override 决策时，THE Pipeline_Engine SHALL 用 Override_Payload 中指定的字段替换当前 Stage 的对应输出字段，替换后验证整体输出仍符合 Stage_Interface 的输出 Schema，验证通过后继续执行下一 Stage
5. IF Override_Payload 中的内容不符合 Stage_Interface 输出 Schema 时，THEN THE Pipeline_Engine SHALL 返回具体的 Schema 校验错误，不执行替换，等待用户修正后重新提交
6. THE Pipeline_Engine SHALL 支持对 Review_Gate 进行配置：可设置为自动通过（跳过审阅，管线全自动执行）或手动审阅（默认）
7. THE Pipeline_Engine SHALL 记录每个 Review_Gate 的审阅历史，包含决策类型、时间戳、Rejection_Feedback 内容（若有）和 Override_Payload（若有），存入 Pipeline_Context
8. WHEN 用户在 Stage 1 的 Review_Gate 选择 Override 并完全替换 Core_Trick 时，THE Pipeline_Engine SHALL 接受用户提供的自定义 Core_Trick JSON，将其作为 Stage 2 的输入上下文，不再使用系统生成的 Core_Trick

---

### Requirement 15: 角色持久化与复用

**User Story:** As a 剧本杀创作者, I want 生成的角色被保存到数据库并可在未来剧本中复用, so that 积累角色资产，减少重复生成成本

#### Acceptance Criteria

1. WHEN Stage 1 生成4个 Character 并通过 Review_Gate 后，THE Pipeline_Engine SHALL 将每个 Character 作为 Character_Record 持久化存储到数据库
2. THE Character_Repository SHALL 支持按以下属性筛选已有角色：MBTI 类型、星座、血型
3. Character 的阵营（Murderer/Innocent）对于多个剧本来说并不固定。
4. WHEN 创作者在 PlayerInput 中指定复用已有角色时，THE Pipeline_Engine SHALL 从 Character_Repository 中加载指定的 Character_Record，跳过该角色的生成步骤
5. THE Pipeline_Engine SHALL 支持混合模式：部分角色从 Character_Repository 加载，其余角色由 Stage 1 新生成
6. IF 从 Character_Repository 加载的角色数量不足4个时，THEN THE Pipeline_Engine SHALL 补充生成剩余数量的新角色
7. THE Character_Record SHALL 包含唯一标识符（characterId，使用 UUID 格式），供关联表和复用时引用

---

### Requirement 16: 剧本持久化

**User Story:** As a 剧本杀创作者, I want 生成完成的剧本完整体被保存到数据库, so that 可以随时查阅历史剧本，并为角色经历记录提供数据基础

###