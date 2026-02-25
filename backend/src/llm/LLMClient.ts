/**
 * LLM Client Interface
 * 
 * 底层 LLM 大模型调用客户端，负责向 AI 服务发送请求并返回文本
 * 支持多提供商适配（OpenAI、Anthropic 等）
 */

/**
 * LLM 请求参数
 */
export interface LLMRequest {
  prompt: string;
  model?: string;
  temperature?: number;
  maxTokens?: number;
}

/**
 * LLM 响应
 */
export interface LLMResponse {
  content: string;
  usage: {
    promptTokens: number;
    completionTokens: number;
  };
}

/**
 * LLM 客户端接口
 * 
 * 所有 LLM 提供商适配器必须实现此接口
 */
export interface LLMClient {
  /**
   * 完整请求模式 - 等待完整响应后返回
   * 
   * @param request - LLM 请求参数
   * @returns Promise<LLMResponse> - 完整响应
   */
  complete(request: LLMRequest): Promise<LLMResponse>;

  /**
   * 流式输出模式 - 逐步返回数据块
   * 
   * @param request - LLM 请求参数
   * @returns AsyncIterable<string> - 异步可迭代的文本块流
   */
  stream(request: LLMRequest): AsyncIterable<string>;
}
