# Script Style Module

叙事风格模块，管理7种预定义的叙事风格，用于影响 Stage 3 生成的文档文字表达。

## 概述

本模块提供 **ScriptStyleManager** 类，管理7种预定义的叙事风格。每种风格包含：

- 风格名称和描述
- Prompt 指令模板
- 语气关键词
- 叙事指南

## 7种预定义风格

### 1. DETECTIVE (正统侦探/悬疑)
- **特点**: 严密逻辑推理，叙事冷静克制
- **语气**: 冷静、理性、严谨、逻辑、克制
- **适用**: 传统本格推理剧本

### 2. DRAMA (戏影侦探/搞笑)
- **特点**: 幽默搞笑基调，谐音梗、无厘头桥段
- **语气**: 幽默、搞笑、轻松、夸张、反转
- **适用**: 轻松娱乐向剧本

### 3. DISCOVER (寻迹侦探/探索)
- **特点**: 多分支多结局，大量隐藏内容
- **语气**: 探索、发现、隐藏、多样、互动
- **适用**: 强调可重玩性的剧本

### 4. DESTINY (命运侦探/浪漫)
- **特点**: 命运交织与浪漫情感基调
- **语气**: 浪漫、唯美、命运、情感、抒情
- **适用**: 情感线丰富的剧本

### 5. DREAM (幻梦侦探/叙诡)
- **特点**: 梦幻叙事手法，真实与幻想交替
- **语气**: 梦幻、超现实、模糊、诡异、多重
- **适用**: 叙述性诡计剧本

### 6. DIMENSION (赛博侦探/科幻)
- **特点**: 高科技设定，赛博朋克美学
- **语气**: 科技、未来、赛博、高科技、冷峻
- **适用**: 科幻背景剧本

### 7. DEATH (幽冥侦探/恐怖)
- **特点**: 恐怖叙事，融合多种恐怖子类型
- **语气**: 恐怖、阴森、诡异、压抑、未知
- **适用**: 恐怖氛围剧本

## 使用方法

### 基础使用

```typescript
import { ScriptStyleManager } from './styles';
import { ScriptStyle } from '../types';

// 获取所有风格
const allStyles = ScriptStyleManager.getAllStyleDefinitions();

// 获取特定风格定义
const detective = ScriptStyleManager.getStyleDefinition(ScriptStyle.DETECTIVE);
console.log(detective.displayName); // "正统侦探（悬疑）"
console.log(detective.description);

// 获取默认风格
const defaultStyle = ScriptStyleManager.getDefaultStyle(); // DETECTIVE
```

### 生成 LLM Prompt 指令

```typescript
// 生成完整的风格指令（用于 LLM Prompt）
const instruction = ScriptStyleManager.generateStyleInstruction(ScriptStyle.DETECTIVE);
console.log(instruction);
// 输出包含：风格名称、描述、Prompt 模板、语气关键词、叙事指南

// 仅获取 Prompt 模板
const promptTemplate = ScriptStyleManager.getPromptTemplate(ScriptStyle.DRAMA);

// 获取语气关键词
const keywords = ScriptStyleManager.getToneKeywords(ScriptStyle.DEATH);

// 获取叙事指南
const guidelines = ScriptStyleManager.getNarrativeGuidelines(ScriptStyle.DREAM);
```

### 在 Stage 3 中应用风格

```typescript
import { ScriptStyleManager } from './styles';

// 从 Worldview 中读取风格
const scriptStyle = worldview.scriptStyle;

// 生成风格指令并附加到 Prompt
const styleInstruction = ScriptStyleManager.generateStyleInstruction(scriptStyle);
const fullPrompt = `
${basePrompt}

${styleInstruction}

请按照以上风格要求生成内容。
`;
```

## 重要说明

### 风格仅影响文字表达

ScriptStyle **仅影响文字表达风格**，不改变核心剧情逻辑：

- ✅ 影响：叙述语气、词汇选择、段落风格
- ❌ 不影响：CoreTrick、GameStructure、BranchCondition、ChoiceQuestion 答案

### 默认风格

如果未指定风格，系统默认使用 **DETECTIVE**（正统侦探/悬疑）风格。

## 测试

运行测试：

```bash
npm test -- styles/
```

## 示例

查看 `example.ts` 文件了解完整的使用示例。

## 扩展

如需添加新的风格：

1. 在 `ScriptStyle` 枚举中添加新类型（`backend/src/types/index.ts`）
2. 在 `ScriptStyleManager.styles` 中添加对应的 `ScriptStyleDefinition`
3. 更新测试以验证新风格
