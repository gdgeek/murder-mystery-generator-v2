import { describe, it, expect } from 'vitest';
import { TrickLibrary } from './TrickLibrary';

describe('TrickLibrary', () => {
  it('should have exactly 8 predefined trick types', () => {
    const allTricks = TrickLibrary.getAllTricks();
    expect(allTricks).toHaveLength(8);
  });

  it('should include all required trick types', () => {
    const trickTypes = TrickLibrary.getAllTrickTypes();
    expect(trickTypes).toContain('Locked_Room');
    expect(trickTypes).toContain('Alibi_Trick');
    expect(trickTypes).toContain('Poison');
    expect(trickTypes).toContain('Disguise');
    expect(trickTypes).toContain('Psychological_Trick');
    expect(trickTypes).toContain('Mechanical_Trick');
    expect(trickTypes).toContain('Clock_Trick');
    expect(trickTypes).toContain('Double_Trick');
  });

  it('should return trick definition by type', () => {
    const lockedRoomTrick = TrickLibrary.getTrickByType('Locked_Room');
    expect(lockedRoomTrick).toBeDefined();
    expect(lockedRoomTrick?.type).toBe('Locked_Room');
    expect(lockedRoomTrick?.name).toBe('密室杀人');
    expect(lockedRoomTrick?.commonMethods).toBeInstanceOf(Array);
    expect(lockedRoomTrick?.commonMethods.length).toBeGreaterThan(0);
  });

  it('should return undefined for non-existent trick type', () => {
    const nonExistent = TrickLibrary.getTrickByType('NonExistent' as any);
    expect(nonExistent).toBeUndefined();
  });

  it('should return correct trick count', () => {
    expect(TrickLibrary.getTrickCount()).toBe(8);
  });

  it('should have detailed descriptions for each trick', () => {
    const allTricks = TrickLibrary.getAllTricks();
    allTricks.forEach((trick) => {
      expect(trick.name).toBeTruthy();
      expect(trick.description).toBeTruthy();
      expect(trick.commonMethods).toBeInstanceOf(Array);
      expect(trick.commonMethods.length).toBeGreaterThan(0);
    });
  });
});
