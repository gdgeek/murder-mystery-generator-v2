# Trick Library Module

推理诡计知识库模块，用于管理和选择剧本杀的核心诡计类型。

## 概述

本模块包含两个核心类：

1. **TrickLibrary** - 预定义的8种诡计类型知识库
2. **UsedTrickRecord** - 已使用诡计记录，确保多样性

## TrickLibrary

### 预定义的8种诡计类型

1. **Locked_Room** (密室杀人) - 在看似完全封闭的空间内发生的谋杀案
2. **Alibi_Trick** (不在场证明诡计) - 凶手通过制造虚假的不在场证明来脱罪
3. **Poison** (毒杀诡计) - 使用毒物进行谋杀
4. **Disguise** (伪装诡计) - 凶手通过伪装身份、外貌或现场来误导调查
5. **Psychological_Trick** (心理诡计) - 利用人的心理盲点、认知偏差或情感弱点
6. **Mechanical_Trick** (机械/物理诡计) - 利用机械装置、物理原理或工具进行作案
7. **Clock_Trick** (时钟诡计) - 通过操纵时间认知来制造不在场证明
8. **Double_Trick** (替身诡计) - 利用替身、双胞胎或相似者制造混淆

### 使用方法

```typescript
import { TrickLibrary } from './tricks';

// 获取所有诡计
const allTricks = TrickLibrary.getAllTricks();

// 获取特定诡计
const lockedRoom = TrickLibrary.getTrickByType('Locked_Room');
console.log(lockedRoom.name); // "密室杀人"
console.log(lockedRoom.description);
console.log(lockedRoom.commonMethods);

// 获取所有诡计类型
const types = TrickLibrary.getAllTrickTypes();
```

## UsedTrickRecord

### 功能

- 跟踪已使用的诡计类型
- 优先选择未使用的诡计类型
- 当所有诡计都使用过后自动重置

### 使用方法

```typescript
import { UsedTrickRecord } from './tricks';

const record = new UsedTrickRecord();

// 选择一个未使用的诡计类型
const trickType = record.selectTrickType();

// 检查是否已使用
if (record.isUsed('Locked_Room')) {
  console.log('密室杀人已被使用');
}

// 获取统计信息
console.log(`已使用: ${record.getUsedCount()}`);
console.log(`剩余: ${record.getRemainingCount()}`);

// 手动重置
record.reset();
```

## 多样性保障

系统通过 `UsedTrickRecord` 确保生成的剧本具有多样性：

1. 每次生成时从未使用的诡计类型中随机选择
2. 当所有8种诡计都使用过一次后，自动重置记录
3. 重新开始新的循环，确保长期使用中的均衡分布

## 测试

运行测试：

```bash
npm test -- tricks/
```

## 示例

查看 `example.ts` 文件了解完整的使用示例。
