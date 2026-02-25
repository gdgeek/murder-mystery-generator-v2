/**
 * Mock LLM Client for Testing
 * 
 * Returns valid JSON responses without calling real APIs
 */

import { LLMClient, LLMRequest, LLMResponse } from './LLMClient';

export class MockLLMClient implements LLMClient {
  /**
   * Complete request mode - returns mock structured data
   */
  async complete(request: LLMRequest): Promise<LLMResponse> {
    const content = this.generateMockResponse(request.prompt);
    
    return {
      content,
      usage: {
        promptTokens: 100,
        completionTokens: 200,
      },
    };
  }

  /**
   * Stream mode - yields mock data in chunks
   */
  async *stream(request: LLMRequest): AsyncIterable<string> {
    const content = this.generateMockResponse(request.prompt);
    
    // Simulate streaming by yielding chunks
    const chunkSize = 50;
    for (let i = 0; i < content.length; i += chunkSize) {
      yield content.slice(i, i + chunkSize);
      // Small delay to simulate streaming
      await new Promise(resolve => setTimeout(resolve, 10));
    }
  }

  /**
   * Generate mock response based on prompt content
   */
  private generateMockResponse(prompt: string): string {
    // Detect what type of generation is being requested
    if (prompt.includes('生成 {{count}} 个独特的角色') || prompt.includes('角色生成')) {
      return this.generateMockCharacters();
    }
    
    if (prompt.includes('世界观') && prompt.includes('era')) {
      return this.generateMockWorldview();
    }
    
    if (prompt.includes('核心诡计') || prompt.includes('诡计类型')) {
      return this.generateMockCoreTrick();
    }
    
    if (prompt.includes('序幕') || prompt.includes('backgroundText')) {
      return this.generateMockPrologue();
    }
    
    if (prompt.includes('第一幕') && prompt.includes('choiceQuestions')) {
      return this.generateMockAct1();
    }
    
    if (prompt.includes('分支') && prompt.includes('act2') || prompt.includes('第二幕')) {
      return this.generateMockBranch(2);
    }
    
    if (prompt.includes('分支') && prompt.includes('act3') || prompt.includes('第三幕')) {
      return this.generateMockBranch(3);
    }
    
    if (prompt.includes('结局') || prompt.includes('ending')) {
      return this.generateMockEnding();
    }
    
    if (prompt.includes('信息碎片') || prompt.includes('informationFragments')) {
      return this.generateMockInformationFragments();
    }
    
    if (prompt.includes('DM 手册') || prompt.includes('fullTimeline')) {
      return this.generateMockDMManual();
    }
    
    if (prompt.includes('凶手') && prompt.includes('fullCrimeAccount')) {
      return this.generateMockMurdererManual();
    }
    
    if (prompt.includes('好人') && prompt.includes('informationFragments')) {
      return this.generateMockInnocentManual();
    }
    
    if (prompt.includes('线索卡') || prompt.includes('clueId')) {
      return this.generateMockClueCards();
    }
    
    // Default fallback
    return '{"result": "mock response"}';
  }

  private generateMockCharacters(): string {
    return JSON.stringify([
      {
        name: '张明',
        zodiac: '白羊座',
        bloodType: 'A',
        personality: '性格开朗，善于交际，但有时过于冲动。喜欢冒险和挑战，对朋友忠诚。',
        appearance: '身材高大，浓眉大眼，总是带着自信的笑容。穿着时尚，喜欢运动装。',
        mbti: 'ENFP',
      },
      {
        name: '李静',
        zodiac: '处女座',
        bloodType: 'B',
        personality: '细心谨慎，追求完美，逻辑思维强。做事有条理，但有时过于挑剔。',
        appearance: '身材匀称，戴着金丝眼镜，气质优雅。喜欢穿职业装，给人专业的印象。',
        mbti: 'ISTJ',
      },
      {
        name: '王浩',
        zodiac: '天蝎座',
        bloodType: 'O',
        personality: '神秘内敛，观察力敏锐，善于隐藏情绪。对感兴趣的事物会全力投入。',
        appearance: '中等身材，眼神深邃，总是若有所思。穿着低调但有品味。',
        mbti: 'INTJ',
      },
      {
        name: '赵雪',
        zodiac: '双鱼座',
        bloodType: 'AB',
        personality: '温柔善良，富有同情心，艺术天赋高。情感丰富，但有时过于敏感。',
        appearance: '身材娇小，长发飘逸，笑容温暖。喜欢穿浪漫风格的衣服。',
        mbti: 'INFP',
      },
    ]);
  }

  private generateMockWorldview(): string {
    return JSON.stringify({
      era: '现代都市',
      location: '海滨别墅',
      socialContext: '一群成功人士聚集在海滨别墅度假，表面和谐的背后隐藏着复杂的利益关系和恩怨情仇。',
    });
  }

  private generateMockCoreTrick(): string {
    return JSON.stringify({
      method: '凶手利用密室的特殊构造，通过暗门进入房间作案后，再从暗门离开，制造了完美的密室假象。',
      motive: '受害者掌握了凶手的商业秘密，威胁要公开，这将导致凶手破产和身败名裂。',
      evidenceChain: ['暗门上的指纹', '受害者手机中的威胁短信', '凶手的财务记录'],
    });
  }

  private generateMockPrologue(): string {
    return JSON.stringify({
      backgroundText: '海风轻拂，别墅内灯火通明。四位老友相聚于此，本应是一场愉快的重聚，却不知命运的齿轮已经开始转动。',
    });
  }

  private generateMockAct1(): string {
    return JSON.stringify({
      narrative: '第一幕：案发现场。清晨，管家发现受害者倒在书房中，门窗紧闭，现场一片狼藉。',
      choiceQuestions: [
        {
          id: 'act1-q1',
          questionText: '根据现场情况，最可疑的线索是什么？',
          options: ['破碎的花瓶', '打开的保险箱', '地上的血迹', '窗户的锁'],
          correctAnswer: '打开的保险箱',
          explanation: '保险箱被打开说明凶手知道密码，这缩小了嫌疑人范围。',
          isBranchingQuestion: false,
          scoreValue: 1,
        },
        {
          id: 'act1-q2',
          questionText: '受害者最后见的人是谁？',
          options: ['张明', '李静', '王浩', '赵雪'],
          correctAnswer: '李静',
          explanation: '根据时间线，李静是最后一个离开书房的人。',
          isBranchingQuestion: false,
          scoreValue: 1,
        },
        {
          id: 'act1-q3',
          questionText: '你认为凶手的主要动机是什么？',
          options: ['金钱', '仇恨', '秘密', '意外'],
          correctAnswer: '秘密',
          explanation: '受害者掌握了重要秘密，这是最强的动机。',
          isBranchingQuestion: true,
          scoreValue: 1,
        },
      ],
      actVote: {
        prompt: '请投票选出你认为的凶手',
        isFinalVote: false,
      },
    });
  }

  private generateMockBranch(actNumber: number): string {
    return JSON.stringify({
      narrative: `第${actNumber}幕分支：调查深入，新的线索浮出水面。`,
      clueDistribution: [`clue-act${actNumber}-1`, `clue-act${actNumber}-2`, `clue-act${actNumber}-3`],
      choiceQuestions: [
        {
          id: `act${actNumber}-branch-q1`,
          questionText: '这个新线索说明了什么？',
          options: ['凶手有同伙', '时间线有误', '现场被伪造', '受害者有秘密'],
          correctAnswer: '现场被伪造',
          explanation: '仔细分析后发现现场有人为布置的痕迹。',
          isBranchingQuestion: false,
          scoreValue: 1,
        },
        {
          id: `act${actNumber}-branch-q2`,
          questionText: '凶手最可能使用的作案工具是？',
          options: ['钝器', '利器', '毒药', '机关'],
          correctAnswer: '机关',
          explanation: '现场痕迹显示使用了某种机械装置。',
          isBranchingQuestion: actNumber === 2,
          scoreValue: 1,
        },
        {
          id: `act${actNumber}-branch-q3`,
          questionText: '关键证据指向谁？',
          options: ['张明', '李静', '王浩', '赵雪'],
          correctAnswer: '王浩',
          explanation: '多个证据链都指向王浩。',
          isBranchingQuestion: actNumber === 2,
          scoreValue: 1,
        },
      ],
      actVote: {
        prompt: '请投票选出你认为的凶手',
        isFinalVote: actNumber === 3,
      },
    });
  }

  private generateMockEnding(): string {
    return JSON.stringify({
      narrativeText: '真相大白，凶手被绳之以法。正义虽然迟到，但从未缺席。',
      triggerPath: '第一幕选择秘密 → 第二幕分支正确 → 第三幕分支正确',
    });
  }

  private generateMockInformationFragments(): string {
    return JSON.stringify({
      innocentFragments: [
        {
          characterName: '张明',
          fragments: ['我看到受害者在案发前接了一个电话', '那天晚上书房的灯一直亮着'],
        },
        {
          characterName: '李静',
          fragments: ['受害者最近在调查一些商业秘密', '我听到书房里有争吵声'],
        },
        {
          characterName: '赵雪',
          fragments: ['王浩那天行为很反常', '我在暗门附近发现了脚印'],
        },
      ],
      murdererStrategies: [
        '在第一幕中，强调自己的不在场证明',
        '在第二幕中，引导大家怀疑其他人',
        '在第三幕中，混淆关键证据的时间线',
      ],
    });
  }

  private generateMockDMManual(): string {
    return JSON.stringify({
      fullTimeline: '案发前一天：受害者发现秘密。案发当晚：凶手实施计划。案发次日：真相逐渐浮出水面。',
      prologueText: '海风轻拂，别墅内灯火通明。四位老友相聚于此，本应是一场愉快的重聚。',
      allClues: [
        {
          clueId: 'clue-1',
          fullDescription: '暗门上发现的指纹，经鉴定属于凶手。',
          relatedCharacters: ['char-1', 'char-3'],
        },
        {
          clueId: 'clue-2',
          fullDescription: '受害者手机中的威胁短信，发送者身份不明。',
          relatedCharacters: ['char-2'],
        },
      ],
      hostingGuide: 'DM应该在每一幕开始时朗读剧情，引导玩家讨论，根据投票结果决定分支走向。',
      suggestedGameplay: '建议每幕讨论时间15分钟，投票后公布结果并进入下一幕。',
    });
  }

  private generateMockMurdererManual(): string {
    return JSON.stringify({
      backgroundStory: '你是一位成功的商人，但受害者掌握了你的秘密，威胁要公开。',
      fullCrimeAccount: '你利用对别墅的熟悉，通过暗门进入书房，在受害者不备时下手，然后从暗门离开。',
      deceptionStrategies: [
        '强调自己当时在客厅，有其他人可以作证',
        '引导大家注意其他可疑的细节',
        '混淆关键证据的时间',
      ],
    });
  }

  private generateMockInnocentManual(): string {
    return JSON.stringify({
      backgroundStory: '你是受害者的老朋友，这次来别墅是为了叙旧。',
      informationFragments: [
        '你看到受害者在案发前接了一个电话，表情很凝重',
        '你听到书房里有争吵的声音',
        '你注意到某个人行为很反常',
      ],
    });
  }

  private generateMockClueCards(): string {
    return JSON.stringify([
      {
        clueId: 'act1-clue-1',
        name: '暗门指纹',
        description: '在书房暗门的把手上发现了清晰的指纹，经鉴定属于在场的某个人。',
        belongsToAct: 1,
      },
      {
        clueId: 'act1-clue-2',
        name: '威胁短信',
        description: '受害者手机中有一条威胁短信，发送时间是案发前一天。',
        belongsToAct: 1,
      },
      {
        clueId: 'act2-clue-1',
        name: '财务记录',
        description: '在受害者的保险箱中发现了一份财务记录，记录了某人的商业秘密。',
        belongsToAct: 2,
      },
      {
        clueId: 'act2-clue-2',
        name: '监控录像',
        description: '别墅的监控录像显示，案发时间段内有人在走廊徘徊。',
        belongsToAct: 2,
      },
      {
        clueId: 'act3-clue-1',
        name: '血迹分析',
        description: '法医分析显示，血迹的分布与现场布置不符，说明现场被人为改动过。',
        belongsToAct: 3,
      },
      {
        clueId: 'act3-clue-2',
        name: '证人证词',
        description: '一位目击者提供了关键证词，指出案发时看到某人从暗门离开。',
        belongsToAct: 3,
      },
    ]);
  }
}
