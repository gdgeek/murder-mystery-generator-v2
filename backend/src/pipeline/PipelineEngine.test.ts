import { describe, it, expect, beforeEach } from 'vitest';
import { PipelineEngine } from './PipelineEngine';
import { StageInterface, GameplayStageInterface } from './StageInterface';
import { PluginInterface } from './PluginInterface';
import { PipelineContext } from './PipelineContext';
import {
  PlayerInput,
  Stage1Output,
  Stage2Input,
  Stage2Output,
  Stage3Input,
  Stage3Output,
  GameplayMode,
  ScriptStyle,
  FACTION_BATTLE_CONFIG,
} from '../types';

// Mock Stage 1
class MockStage1 implements StageInterface<PlayerInput, Stage1Output> {
  readonly inputSchema = { type: 'object' };
  readonly outputSchema = { type: 'object' };

  async execute(input: PlayerInput, context: PipelineContext): Promise<Stage1Output> {
    return {
      characters: [
        { id: '1', name: 'Alice', zodiac: 'Aries', bloodType: 'A', personality: 'Brave', appearance: 'Tall', mbti: 'INTJ' },
        { id: '2', name: 'Bob', zodiac: 'Taurus', bloodType: 'B', personality: 'Calm', appearance: 'Short', mbti: 'ENFP' },
        { id: '3', name: 'Charlie', zodiac: 'Gemini', bloodType: 'O', personality: 'Smart', appearance: 'Medium', mbti: 'ISTP' },
        { id: '4', name: 'Diana', zodiac: 'Cancer', bloodType: 'AB', personality: 'Kind', appearance: 'Slim', mbti: 'ESFJ' },
      ],
      worldview: {
        era: 'Modern',
        location: 'City',
        socialContext: 'Urban',
        scriptStyle: ScriptStyle.DETECTIVE,
      },
      coreTrick: {
        trickType: 'Locked_Room',
        method: 'Secret passage',
        motive: 'Revenge',
        evidenceChain: ['Clue 1', 'Clue 2'],
      },
      murdererIndex: 0,
    };
  }
}

// Mock Stage 2
class MockStage2 implements GameplayStageInterface {
  readonly inputSchema = { type: 'object' };
  readonly outputSchema = { type: 'object' };
  readonly gameplayConfig = FACTION_BATTLE_CONFIG;

  async execute(input: Stage2Input, context: PipelineContext): Promise<Stage2Output> {
    return {
      gameStructure: {
        prologue: { backgroundText: 'Prologue' },
        act1: {
          actNumber: 1,
          narrative: 'Act 1',
          choiceQuestions: [
            {
              id: 'q1',
              questionText: 'Question 1',
              options: ['A', 'B', 'C', 'D'],
              correctAnswer: 'A',
              explanation: 'Explanation',
              isBranchingQuestion: false,
              scoreValue: 1,
            },
            {
              id: 'q2',
              questionText: 'Question 2',
              options: ['A', 'B', 'C', 'D'],
              correctAnswer: 'B',
              explanation: 'Explanation',
              isBranchingQuestion: true,
              scoreValue: 1,
            },
          ],
          actVote: { prompt: 'Vote', isFinalVote: false },
        },
        act2: {
          actNumber: 2,
          branches: [
            {
              branchId: 'b1',
              branchCondition: { previousActNumber: 1, requiredVoteResult: 'A' },
              narrative: 'Branch 1',
              clueDistribution: [],
              choiceQuestions: [
                {
                  id: 'q3',
                  questionText: 'Question 3',
                  options: ['A', 'B', 'C', 'D'],
                  correctAnswer: 'A',
                  explanation: 'Explanation',
                  isBranchingQuestion: false,
                  scoreValue: 1,
                },
                {
                  id: 'q4',
                  questionText: 'Question 4',
                  options: ['A', 'B', 'C', 'D'],
                  correctAnswer: 'B',
                  explanation: 'Explanation',
                  isBranchingQuestion: true,
                  scoreValue: 1,
                },
              ],
              actVote: { prompt: 'Vote', isFinalVote: false },
            },
            {
              branchId: 'b2',
              branchCondition: { previousActNumber: 1, requiredVoteResult: 'B' },
              narrative: 'Branch 2',
              clueDistribution: [],
              choiceQuestions: [
                {
                  id: 'q5',
                  questionText: 'Question 5',
                  options: ['A', 'B', 'C', 'D'],
                  correctAnswer: 'A',
                  explanation: 'Explanation',
                  isBranchingQuestion: false,
                  scoreValue: 1,
                },
                {
                  id: 'q6',
                  questionText: 'Question 6',
                  options: ['A', 'B', 'C', 'D'],
                  correctAnswer: 'B',
                  explanation: 'Explanation',
                  isBranchingQuestion: true,
                  scoreValue: 1,
                },
              ],
              actVote: { prompt: 'Vote', isFinalVote: false },
            },
          ],
        },
        act3: {
          actNumber: 3,
          branches: [
            {
              branchId: 'b3',
              branchCondition: { previousActNumber: 2, requiredVoteResult: 'A' },
              narrative: 'Branch 3',
              clueDistribution: [],
              choiceQuestions: [
                {
                  id: 'q7',
                  questionText: 'Question 7',
                  options: ['A', 'B', 'C', 'D'],
                  correctAnswer: 'A',
                  explanation: 'Explanation',
                  isBranchingQuestion: false,
                  scoreValue: 1,
                },
                {
                  id: 'q8',
                  questionText: 'Question 8',
                  options: ['A', 'B', 'C', 'D'],
                  correctAnswer: 'B',
                  explanation: 'Explanation',
                  isBranchingQuestion: false,
                  scoreValue: 1,
                },
              ],
              actVote: { prompt: 'Final Vote', isFinalVote: true },
            },
            {
              branchId: 'b4',
              branchCondition: { previousActNumber: 2, requiredVoteResult: 'B' },
              narrative: 'Branch 4',
              clueDistribution: [],
              choiceQuestions: [
                {
                  id: 'q9',
                  questionText: 'Question 9',
                  options: ['A', 'B', 'C', 'D'],
                  correctAnswer: 'A',
                  explanation: 'Explanation',
                  isBranchingQuestion: false,
                  scoreValue: 1,
                },
                {
                  id: 'q10',
                  questionText: 'Question 10',
                  options: ['A', 'B', 'C', 'D'],
                  correctAnswer: 'B',
                  explanation: 'Explanation',
                  isBranchingQuestion: false,
                  scoreValue: 1,
                },
              ],
              actVote: { prompt: 'Final Vote', isFinalVote: true },
            },
          ],
        },
        epilogue: {
          endings: [
            {
              endingId: 'e1',
              endingType: 'Murderer_Escapes',
              triggerPath: 'Path 1',
              narrativeText: 'Ending 1',
            },
            {
              endingId: 'e2',
              endingType: 'Innocents_Win',
              triggerPath: 'Path 2',
              narrativeText: 'Ending 2',
            },
            {
              endingId: 'e3',
              endingType: 'Partial_Truth',
              triggerPath: 'Path 3',
              narrativeText: 'Ending 3',
            },
          ],
        },
      },
    };
  }
}

// Mock Stage 3
class MockStage3 implements StageInterface<Stage3Input, Stage3Output> {
  readonly inputSchema = { type: 'object' };
  readonly outputSchema = { type: 'object' };

  async execute(input: Stage3Input, context: PipelineContext): Promise<Stage3Output> {
    return {
      dmManual: {
        fullTimeline: 'Timeline',
        prologueText: 'Prologue',
        allBranches: [
          { actNumber: 2, branchId: 'b1', narrative: 'Branch 1' },
          { actNumber: 2, branchId: 'b2', narrative: 'Branch 2' },
          { actNumber: 3, branchId: 'b3', narrative: 'Branch 3' },
          { actNumber: 3, branchId: 'b4', narrative: 'Branch 4' },
        ],
        allClues: [
          { clueId: 'c1', fullDescription: 'Clue 1', relatedCharacters: ['1'] },
        ],
        questionAnswers: [
          { questionId: 'q1', correctAnswer: 'A', explanation: 'Explanation' },
        ],
        finalVoteAnswer: '1',
        allEndings: [
          { endingId: 'e1', endingType: 'Murderer_Escapes', triggerPath: 'Path 1', narrativeText: 'Ending 1' },
          { endingId: 'e2', endingType: 'Innocents_Win', triggerPath: 'Path 2', narrativeText: 'Ending 2' },
          { endingId: 'e3', endingType: 'Partial_Truth', triggerPath: 'Path 3', narrativeText: 'Ending 3' },
        ],
        hostingGuide: 'Guide',
        scoringRules: 'Rules',
        maxScorePerAct: { act1: 2, act2: 2, act3: 2 },
      },
      playerManuals: [
        { characterId: '1', faction: 'Murderer', backgroundStory: 'Story 1', fullCrimeAccount: 'Crime account', deceptionStrategies: ['Strategy 1'] },
        { characterId: '2', faction: 'Innocent', backgroundStory: 'Story 2', informationFragments: ['Fragment 1'] },
        { characterId: '3', faction: 'Innocent', backgroundStory: 'Story 3', informationFragments: ['Fragment 2'] },
        { characterId: '4', faction: 'Innocent', backgroundStory: 'Story 4', informationFragments: ['Fragment 3'] },
      ],
      clueCards: [
        { clueId: 'c1', name: 'Clue 1', description: 'Description', belongsToAct: 1 },
      ],
    };
  }
}

// Mock Plugin
class MockPlugin implements PluginInterface<unknown> {
  readonly id = 'mock-plugin';
  enabled = true;

  async process(data: unknown, context: PipelineContext): Promise<unknown> {
    return data;
  }
}

describe('PipelineEngine', () => {
  let engine: PipelineEngine;

  beforeEach(() => {
    engine = new PipelineEngine();
  });

  it('should register stages successfully', () => {
    expect(() => {
      engine.registerStage(1, new MockStage1());
      engine.registerStage(2, new MockStage2());
      engine.registerStage(3, new MockStage3());
    }).not.toThrow();
  });

  it('should throw error when running without all stages registered', async () => {
    engine.registerStage(1, new MockStage1());
    
    await expect(engine.run({})).rejects.toThrow('All three stages must be registered');
  });

  it('should execute pipeline successfully with all stages', async () => {
    engine.registerStage(1, new MockStage1());
    engine.registerStage(2, new MockStage2());
    engine.registerStage(3, new MockStage3());
    engine.configureReviewGate(1, 'auto-approve');
    engine.configureReviewGate(2, 'auto-approve');
    engine.configureReviewGate(3, 'auto-approve');

    const result = await engine.run({});

    expect(result).toBeDefined();
    expect(result.characters).toHaveLength(4);
    expect(result.worldview).toBeDefined();
    expect(result.coreTrick).toBeDefined();
    expect(result.gameStructure).toBeDefined();
    expect(result.dmManual).toBeDefined();
    expect(result.playerManuals).toHaveLength(4);
    expect(result.metadata).toBeDefined();
  });

  it('should register and execute plugins', async () => {
    engine.registerStage(1, new MockStage1());
    engine.registerStage(2, new MockStage2());
    engine.registerStage(3, new MockStage3());
    
    const plugin = new MockPlugin();
    engine.registerPlugin(1, plugin);
    
    engine.configureReviewGate(1, 'auto-approve');
    engine.configureReviewGate(2, 'auto-approve');
    engine.configureReviewGate(3, 'auto-approve');

    const result = await engine.run({ pluginConfig: [{ pluginId: 'mock-plugin', enabled: true }] });

    expect(result).toBeDefined();
  });

  it('should enable and disable plugins', () => {
    const plugin = new MockPlugin();
    engine.registerPlugin(1, plugin);

    expect(() => engine.enablePlugin('mock-plugin')).not.toThrow();
    expect(() => engine.disablePlugin('mock-plugin')).not.toThrow();
  });

  it('should throw error for unknown plugin', () => {
    expect(() => engine.enablePlugin('unknown-plugin')).toThrow('Plugin unknown-plugin not found');
  });
});
