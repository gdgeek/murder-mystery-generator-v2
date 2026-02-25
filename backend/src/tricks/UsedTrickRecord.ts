import { TrickType } from '../types';
import { TrickLibrary } from './TrickLibrary';

/**
 * 已使用诡计记录 - 系统维护的历史生成记录
 * 标记哪些 TrickType 已被使用，用于多样性约束
 */
export class UsedTrickRecord {
  private usedTypes: Set<TrickType>;
  private lastResetAt?: Date;

  constructor() {
    this.usedTypes = new Set();
  }

  /**
   * 选择一个未使用的诡计类型
   * 优先选择未使用的 TrickType，全部用完后重置记录
   * @returns 选中的诡计类型
   */
  selectTrickType(): TrickType {
    const allTypes = TrickLibrary.getAllTrickTypes();
    const unusedTypes = allTypes.filter((type) => !this.usedTypes.has(type));

    // 如果所有诡计类型都已使用，重置记录
    if (unusedTypes.length === 0) {
      this.reset();
      return this.selectTrickType();
    }

    // 从未使用的诡计类型中随机选择一个
    const selectedType = unusedTypes[Math.floor(Math.random() * unusedTypes.length)];
    this.markAsUsed(selectedType);
    return selectedType;
  }

  /**
   * 标记某个诡计类型为已使用
   */
  markAsUsed(type: TrickType): void {
    this.usedTypes.add(type);
  }

  /**
   * 检查某个诡计类型是否已使用
   */
  isUsed(type: TrickType): boolean {
    return this.usedTypes.has(type);
  }

  /**
   * 获取所有已使用的诡计类型
   */
  getUsedTypes(): TrickType[] {
    return Array.from(this.usedTypes);
  }

  /**
   * 获取所有未使用的诡计类型
   */
  getUnusedTypes(): TrickType[] {
    const allTypes = TrickLibrary.getAllTrickTypes();
    return allTypes.filter((type) => !this.usedTypes.has(type));
  }

  /**
   * 重置已使用记录
   */
  reset(): void {
    this.usedTypes.clear();
    this.lastResetAt = new Date();
  }

  /**
   * 获取上次重置时间
   */
  getLastResetAt(): Date | undefined {
    return this.lastResetAt;
  }

  /**
   * 获取已使用诡计类型的数量
   */
  getUsedCount(): number {
    return this.usedTypes.size;
  }

  /**
   * 获取剩余可用诡计类型的数量
   */
  getRemainingCount(): number {
    return TrickLibrary.getTrickCount() - this.usedTypes.size;
  }
}
