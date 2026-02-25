import { PipelineContext } from './PipelineContext';

/**
 * PluginInterface - 过程插件接口
 * 
 * Pipeline_Plugin 可插入任意两个 Stage 之间，接收上一 Stage（或上一插件）的 JSON 输出，
 * 处理后输出同结构或增强结构的 JSON，传给下一插件或下一 Stage。
 * 
 * 典型插件类型：
 * - 内容增强插件：丰富角色或世界观细节
 * - 风格注入插件：注入 Script_Style
 * - 一致性检查插件：验证内容逻辑一致性
 * - 多样性检查插件：检测与历史生成内容的相似度
 * 
 * @template T - 插件处理的数据类型（通常为 Stage 输出类型）
 */
export interface PluginInterface<T> {
  /**
   * 插件唯一标识符
   */
  readonly id: string;

  /**
   * 插件启用状态
   * 
   * 禁用的插件在管线执行时被跳过，不影响其他插件和 Stage。
   * Pipeline_Engine 支持对每个已注册的插件独立执行启用或禁用操作。
   */
  enabled: boolean;

  /**
   * 处理数据
   * 
   * @param data - 输入数据（来自上一 Stage 或上一插件）
   * @param context - 管线执行上下文，插件可读取或修改上下文信息
   * @returns Promise<T> - 处理后的数据（同结构或增强结构）
   * @throws Error - 当处理失败时抛出错误，Pipeline_Engine 将记录失败信息并终止管线执行
   */
  process(data: T, context: PipelineContext): Promise<T>;
}
