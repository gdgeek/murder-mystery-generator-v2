import { describe, it, expect, beforeEach, vi } from 'vitest';
import { Stage1Background } from './Stage1Background';
import { GenerationFramework } from '../framework/GenerationFramework';
import { UsedTrickRecord } from '../tricks/UsedTrickRecord';
import { CharacterRepository } from '../db/CharacterRepository';
import { PipelineContext } from '../pipeline/PipelineContext';
import { PlayerInput, ScriptStyle, Character, Worldview, CoreTrick } from '../types';

describe('Stage1Background', () => {
  let stage1: Stage1Background;
  let mockGenerationFramework: GenerationFramework;
  let mockUsedTrickRecord: UsedTrickRecord;
  let mockCharacterRepository: CharacterRepository;
  let mockContext: PipelineContext;

  beforeEach(() => {
    // Mock GenerationFramework
    mockGenerationFramework = {
      generate: vi.fn(),
    } as any;

    // Mock UsedTrickRecord
    mockUsedTrickRecord = {
      selectTrickType: vi.fn().mockReturnValue('Locked_Room'),
    } as any;

    // Mock CharacterRepository
    mockCharacterRepository = {
      findById: vi.fn(),
      saveMany: vi.fn(),
    } as any;

    // Create Stage1Background instance
    stage1 = new Stage1Background(
      mockGenerationFramework,
      mockUsedTrickRecord,
      mockCharacterRepository
    );

    // Mock PipelineContext
    mockContext = {
      scriptStyle: ScriptStyle.DETECTIVE,
      diversitySeed: 'test-seed-123',
      enabledPlugins: [],
      runtimeConfig: {},
      metadata: {
        startedAt: new Date().toISOString(),
        stageTimings: {},
        trickType: 'Locked_Room',
        scriptStyle: ScriptStyle.DETECTIVE,
        diversitySeed: 'test-seed-123',
      },
      reviewHistory: [],
    };
  });

  it('should have correct input and output schemas', () => {
    expect(stage1.inputSchema).toBeDefined();
    expect(stage1.outputSchema).toBeDefined();
    expect(stage1.inputSchema.type).toBe('object');
    expect(stage1.outputSchema.type).toBe('object');
  });

  it('should generate 4 characters when no reuse', async () => {
    // Mock character generation
    const mockCharacters: Omit<Character, 'id'>[] = [
      {
        name: '张三',
        zodiac: '白羊座',
        bloodType: 'A',
        personality: '性格开朗',
        appearance: '相貌英俊',
        mbti: 'INTJ',
      },
      {
        name: '李四',
        zodiac: '金牛座',
        bloodType: 'B',
        personality: '性格内向',
        appearance: '相貌清秀',
        mbti: 'INFP',
      },
      {
        name: '王五',
        zodiac: '双子座',
        bloodType: 'AB',
        personality: '性格活泼',
        appearance: '相貌可爱',
        mbti: 'ENFP',
      },
      {
        name: '赵六',
        zodiac: '巨蟹座',
        bloodType: 'O',
        personality: '性格沉稳',
        appearance: '相貌端庄',
        mbti: 'ISTJ',
      },
    ];

    const mockWorldview: Omit<Worldview, 'scriptStyle'> = {
      era: '现代',
      location: '孤岛别墅',
      socialContext: '一群朋友聚会',
    };

    const mockCoreTrick: Omit<CoreTrick, 'trickType'> = {
      method: '利用密室机关',
      motive: '财产纠纷',
      evidenceChain: ['证据1', '证据2', '证据3'],
    };

    // Setup mocks
    (mockGenerationFramework.generate as any)
      .mockResolvedValueOnce(mockCharacters)
      .mockResolvedValueOnce(mockWorldview)
      .mockResolvedValueOnce(mockCoreTrick);

    const input: PlayerInput = {
      scriptStyle: ScriptStyle.DETECTIVE,
      diversitySeed: 'test-seed-123',
    };

    const result = await stage1.execute(input, mockContext);

    // Verify results
    expect(result.characters).toHaveLength(4);
    expect(result.characters[0]).toHaveProperty('id');
    expect(result.worldview.scriptStyle).toBe(ScriptStyle.DETECTIVE);
    expect(result.coreTrick.trickType).toBe('Locked_Room');
    expect(result.murdererIndex).toBeGreaterThanOrEqual(0);
    expect(result.murdererIndex).toBeLessThanOrEqual(3);
  });

  it('should handle character reuse', async () => {
    const reusedCharacter: Character = {
      id: 'existing-char-id',
      name: '已有角色',
      zodiac: '天秤座',
      bloodType: 'A',
      personality: '性格温和',
      appearance: '相貌普通',
      mbti: 'ISFJ',
    };

    // Mock repository to return existing character
    (mockCharacterRepository.findById as any).mockResolvedValue({
      characterId: reusedCharacter.id,
      name: reusedCharacter.name,
      zodiac: reusedCharacter.zodiac,
      bloodType: reusedCharacter.bloodType,
      personality: reusedCharacter.personality,
      appearance: reusedCharacter.appearance,
      mbti: reusedCharacter.mbti,
      createdAt: new Date().toISOString(),
    });

    // Mock generation for remaining 3 characters
    const mockNewCharacters: Omit<Character, 'id'>[] = [
      {
        name: '新角色1',
        zodiac: '射手座',
        bloodType: 'B',
        personality: '性格豪爽',
        appearance: '相貌粗犷',
        mbti: 'ESTP',
      },
      {
        name: '新角色2',
        zodiac: '摩羯座',
        bloodType: 'AB',
        personality: '性格严谨',
        appearance: '相貌严肃',
        mbti: 'ESTJ',
      },
      {
        name: '新角色3',
        zodiac: '水瓶座',
        bloodType: 'O',
        personality: '性格独立',
        appearance: '相貌独特',
        mbti: 'INTP',
      },
    ];

    const mockWorldview: Omit<Worldview, 'scriptStyle'> = {
      era: '现代',
      location: '都市公寓',
      socialContext: '商业竞争',
    };

    const mockCoreTrick: Omit<CoreTrick, 'trickType'> = {
      method: '心理诡计',
      motive: '复仇',
      evidenceChain: ['线索A', '线索B', '线索C'],
    };

    (mockGenerationFramework.generate as any)
      .mockResolvedValueOnce(mockNewCharacters)
      .mockResolvedValueOnce(mockWorldview)
      .mockResolvedValueOnce(mockCoreTrick);

    const input: PlayerInput = {
      scriptStyle: ScriptStyle.DETECTIVE,
      diversitySeed: 'test-seed-456',
      reuseCharacterIds: ['existing-char-id'],
    };

    const result = await stage1.execute(input, mockContext);

    // Verify results
    expect(result.characters).toHaveLength(4);
    expect(result.characters[0].id).toBe('existing-char-id');
    expect(result.characters[0].name).toBe('已有角色');
    expect(mockCharacterRepository.findById).toHaveBeenCalledWith('existing-char-id');
  });

  it('should use default script style if not provided', async () => {
    const mockCharacters: Omit<Character, 'id'>[] = Array(4).fill({
      name: '测试角色',
      zodiac: '白羊座',
      bloodType: 'A',
      personality: '测试性格',
      appearance: '测试相貌',
      mbti: 'INTJ',
    });

    const mockWorldview: Omit<Worldview, 'scriptStyle'> = {
      era: '现代',
      location: '测试地点',
      socialContext: '测试背景',
    };

    const mockCoreTrick: Omit<CoreTrick, 'trickType'> = {
      method: '测试手法',
      motive: '测试动机',
      evidenceChain: ['证据1'],
    };

    (mockGenerationFramework.generate as any)
      .mockResolvedValueOnce(mockCharacters)
      .mockResolvedValueOnce(mockWorldview)
      .mockResolvedValueOnce(mockCoreTrick);

    const input: PlayerInput = {}; // No scriptStyle provided

    const result = await stage1.execute(input, mockContext);

    expect(result.worldview.scriptStyle).toBe(ScriptStyle.DETECTIVE);
  });
});
