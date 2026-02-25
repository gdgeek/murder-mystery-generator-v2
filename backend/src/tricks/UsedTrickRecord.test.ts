import { describe, it, expect, beforeEach } from 'vitest';
import { UsedTrickRecord } from './UsedTrickRecord';
import { TrickLibrary } from './TrickLibrary';

describe('UsedTrickRecord', () => {
  let record: UsedTrickRecord;

  beforeEach(() => {
    record = new UsedTrickRecord();
  });

  it('should start with no used tricks', () => {
    expect(record.getUsedCount()).toBe(0);
    expect(record.getRemainingCount()).toBe(8);
  });

  it('should select an unused trick type', () => {
    const selectedType = record.selectTrickType();
    expect(TrickLibrary.getAllTrickTypes()).toContain(selectedType);
    expect(record.isUsed(selectedType)).toBe(true);
    expect(record.getUsedCount()).toBe(1);
  });

  it('should prioritize unused trick types', () => {
    const usedTypes = new Set<string>();
    
    // Select 8 tricks (all available)
    for (let i = 0; i < 8; i++) {
      const selectedType = record.selectTrickType();
      expect(usedTypes.has(selectedType)).toBe(false);
      usedTypes.add(selectedType);
    }
    
    expect(record.getUsedCount()).toBe(8);
    expect(record.getRemainingCount()).toBe(0);
  });

  it('should reset when all tricks are used', () => {
    // Use all 8 tricks
    for (let i = 0; i < 8; i++) {
      record.selectTrickType();
    }
    
    expect(record.getUsedCount()).toBe(8);
    
    // The 9th selection should trigger a reset
    const ninthSelection = record.selectTrickType();
    expect(TrickLibrary.getAllTrickTypes()).toContain(ninthSelection);
    expect(record.getUsedCount()).toBe(1);
    expect(record.getLastResetAt()).toBeDefined();
  });

  it('should mark trick as used', () => {
    record.markAsUsed('Locked_Room');
    expect(record.isUsed('Locked_Room')).toBe(true);
    expect(record.getUsedCount()).toBe(1);
  });

  it('should return used and unused types', () => {
    record.markAsUsed('Locked_Room');
    record.markAsUsed('Poison');
    
    const usedTypes = record.getUsedTypes();
    expect(usedTypes).toContain('Locked_Room');
    expect(usedTypes).toContain('Poison');
    expect(usedTypes).toHaveLength(2);
    
    const unusedTypes = record.getUnusedTypes();
    expect(unusedTypes).not.toContain('Locked_Room');
    expect(unusedTypes).not.toContain('Poison');
    expect(unusedTypes).toHaveLength(6);
  });

  it('should reset correctly', () => {
    record.markAsUsed('Locked_Room');
    record.markAsUsed('Poison');
    expect(record.getUsedCount()).toBe(2);
    
    record.reset();
    expect(record.getUsedCount()).toBe(0);
    expect(record.getRemainingCount()).toBe(8);
    expect(record.getLastResetAt()).toBeDefined();
  });

  it('should handle multiple resets', () => {
    // First cycle
    for (let i = 0; i < 8; i++) {
      record.selectTrickType();
    }
    
    // Second cycle (triggers reset)
    record.selectTrickType();
    const firstResetTime = record.getLastResetAt();
    expect(firstResetTime).toBeDefined();
    
    // Complete second cycle
    for (let i = 0; i < 7; i++) {
      record.selectTrickType();
    }
    
    // Third cycle (triggers another reset)
    record.selectTrickType();
    const secondResetTime = record.getLastResetAt();
    expect(secondResetTime).toBeDefined();
    expect(secondResetTime!.getTime()).toBeGreaterThanOrEqual(firstResetTime!.getTime());
  });
});
