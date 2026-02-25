import { TrickType } from '../types';

/**
 * 诡计定义 - 包含诡计类型的详细信息
 */
export interface TrickDefinition {
  type: TrickType;
  name: string;
  description: string;
  commonMethods: string[];
}

/**
 * 推理诡计知识库 - 包含系统预定义的诡计类型集合
 * 用于生成 Core_Trick 时参考，避免重复使用相同诡计类型
 */
export class TrickLibrary {
  private static readonly tricks: TrickDefinition[] = [
    {
      type: 'Locked_Room',
      name: '密室杀人',
      description: '在看似完全封闭的空间内发生的谋杀案，凶手如何进出成为核心谜题',
      commonMethods: [
        '利用物理机关（如冰块、绳索）制造密室假象',
        '通过特殊通道（暗门、通风管道）进出',
        '利用时间差（提前布置或延迟发现）',
        '伪造密室状态（从内部反锁后离开）',
      ],
    },
    {
      type: 'Alibi_Trick',
      name: '不在场证明诡计',
      description: '凶手通过制造虚假的不在场证明来脱罪',
      commonMethods: [
        '利用时钟诡计制造时间差',
        '找人冒充自己或伪造目击证词',
        '利用交通工具快速往返',
        '预先录制音频或视频作为证据',
      ],
    },
    {
      type: 'Poison',
      name: '毒杀诡计',
      description: '使用毒物进行谋杀，毒物的来源、投放方式和发作时间是关键',
      commonMethods: [
        '在食物或饮料中下毒',
        '利用慢性毒物延迟发作',
        '通过皮肤接触或呼吸传播毒物',
        '伪装成意外中毒或疾病',
      ],
    },
    {
      type: 'Disguise',
      name: '伪装诡计',
      description: '凶手通过伪装身份、外貌或现场来误导调查',
      commonMethods: [
        '假扮他人身份作案',
        '伪造现场证据指向他人',
        '利用相似外貌制造混淆',
        '伪装死亡时间或死因',
      ],
    },
    {
      type: 'Psychological_Trick',
      name: '心理诡计',
      description: '利用人的心理盲点、认知偏差或情感弱点进行诡计',
      commonMethods: [
        '利用目击者的心理暗示',
        '制造恐慌或混乱转移注意力',
        '利用受害者的心理弱点诱导行为',
        '通过心理操控让他人成为替罪羊',
      ],
    },
    {
      type: 'Mechanical_Trick',
      name: '机械/物理诡计',
      description: '利用机械装置、物理原理或工具进行作案',
      commonMethods: [
        '设置自动触发的机关',
        '利用重力、杠杆等物理原理',
        '使用特殊工具制造假象',
        '通过机械装置远程作案',
      ],
    },
    {
      type: 'Clock_Trick',
      name: '时钟诡计',
      description: '通过操纵时间认知来制造不在场证明或误导调查',
      commonMethods: [
        '调整时钟制造时间差',
        '利用时区差异',
        '伪造死亡时间',
        '利用日出日落等自然现象误导时间判断',
      ],
    },
    {
      type: 'Double_Trick',
      name: '替身诡计',
      description: '利用替身、双胞胎或相似者制造混淆',
      commonMethods: [
        '利用双胞胎或相似者互换身份',
        '制造"死者"实际未死的假象',
        '让替身代替真凶出现',
        '利用多重身份混淆调查',
      ],
    },
  ];

  /**
   * 获取所有诡计定义
   */
  static getAllTricks(): TrickDefinition[] {
    return [...this.tricks];
  }

  /**
   * 根据类型获取诡计定义
   */
  static getTrickByType(type: TrickType): TrickDefinition | undefined {
    return this.tricks.find((trick) => trick.type === type);
  }

  /**
   * 获取所有诡计类型
   */
  static getAllTrickTypes(): TrickType[] {
    return this.tricks.map((trick) => trick.type);
  }

  /**
   * 获取诡计数量
   */
  static getTrickCount(): number {
    return this.tricks.length;
  }
}
