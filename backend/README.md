# Murder Mystery Generator - Backend

基于渲染管线（Rendering Pipeline）架构的剧本杀自动生成系统后端。

## 项目结构

```
backend/
├── src/
│   ├── llm/              # LLM 客户端接口与提供商实现
│   ├── framework/        # 通用文本生成框架（封装 LLM 调用）
│   ├── pipeline/         # 管线引擎、上下文、接口定义
│   ├── stages/           # Stage 1/2/3 实现
│   ├── plugins/          # 管线插件（内容增强、一致性检查等）
│   ├── tricks/           # 推理诡计知识库
│   ├── styles/           # 叙事风格定义
│   ├── schemas/          # JSON Schema 定义
│   ├── db/               # 数据库层（Repository 实现）
│   └── api/              # Express API 路由
├── package.json
└── tsconfig.json
```

## 技术栈

- **运行时**: Node.js + TypeScript (ES2022)
- **Web 框架**: Express
- **Schema 校验**: Zod
- **数据库**: 关系型数据库（待选型）
- **测试**: Vitest

## 开发命令

```bash
# 安装依赖
npm install

# 开发模式（热重载）
npm run dev

# 构建
npm run build

# 生产运行
npm start

# 测试
npm test

# 测试 UI
npm run test:ui
```

## 架构概览

系统采用三阶段渲染管线架构：

```
PlayerInput
  → Stage 1: 背景内容生成（角色、世界观、核心诡计）
  → [Plugin Slot 1-2]
  → Stage 2: 游戏框架生成（可玩性、博弈、玩法）
  → [Plugin Slot 3-4]
  → Stage 3: 剧本物料生成（文笔风格 + 线索卡片等）
  → FinalOutput (JSON)
```

每个 Stage 之间可插入零个或多个 Pipeline_Plugin，支持内容增强、一致性检查、风格注入等功能。

## 设计原则

- **Unix 分离原则**: Pipeline_Engine 负责编排（机制），Stage 负责生成逻辑（策略）
- **SOLID OCP**: 新增 Stage 实现通过扩展接口完成，不修改管线核心
- **可替换性**: Stage 2 是核心可替换模块，支持不同玩法模式热插拔

## 下一步

参考 `.kiro/specs/murder-mystery-generator/tasks.md` 中的实现计划，按顺序完成各模块开发。
