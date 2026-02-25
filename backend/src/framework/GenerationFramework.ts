/**
 * Generation Framework
 * 
 * 底层通用文本生成框架，封装 LLM_Client，提供重试、流式输出、结构化输出等能力
 */

import { LLMClient, LLMRequest } from '../llm/LLMClient';
import { renderPrompt, validateTemplateVariables } from './PromptTemplate';
import Ajv, { JSONSchemaType, ValidateFunction } from 'ajv';

/**
 * 生成选项
 */
export interface GenerationOptions<T> {
  promptTemplate: string;                    // Prompt 模板字符串
  variables: Record<string, unknown>;        // 变量字典
  outputSchema?: JSONSchemaType<T>;          // 输出 JSON Schema（可选）
  maxRetries?: number;                       // 最大重试次数，默认 3
  streaming?: boolean;                       // 是否启用流式输出，默认 false
  onChunk?: (chunk: string) => void;         // 流式输出回调
  model?: string;                            // LLM 模型名称（可选）
  temperature?: number;                      // 温度参数（可选）
  maxTokens?: number;                        // 最大 token 数（可选）
}

/**
 * Generation Framework 接口
 */
export interface GenerationFramework {
  generate<T>(options: GenerationOptions<T>): Promise<T>;
}

/**
 * Generation Framework 实现
 */
export class DefaultGenerationFramework implements GenerationFramework {
  private ajv: Ajv;

  constructor(private llmClient: LLMClient) {
    this.ajv = new Ajv({ allErrors: true });
  }

  /**
   * 生成结构化数据
   * 
   * 流程：
   * 1. 验证模板变量完整性
   * 2. 渲染 Prompt 模板
   * 3. 调用 LLM_Client（支持流式或完整模式）
   * 4. 解析响应为结构化数据
   * 5. JSON Schema 校验（如果提供）
   * 6. 校验失败时重试（最多 maxRetries 次）
   * 
   * @param options - 生成选项
   * @returns Promise<T> - 结构化数据
   * @throws Error - 当所有重试耗尽或模板变量缺失时抛出错误
   */
  async generate<T>(options: GenerationOptions<T>): Promise<T> {
    const {
      promptTemplate,
      variables,
      outputSchema,
      maxRetries = 3,
      streaming = false,
      onChunk,
      model,
      temperature,
      maxTokens,
    } = options;

    // 1. 验证模板变量完整性
    const missingVariables = validateTemplateVariables(promptTemplate, variables);
    if (missingVariables.length > 0) {
      throw new Error(
        `Missing template variables: ${missingVariables.join(', ')}`
      );
    }

    // 2. 渲染 Prompt 模板
    const prompt = renderPrompt(promptTemplate, variables);

    // 准备 LLM 请求
    const llmRequest: LLMRequest = {
      prompt,
      model,
      temperature,
      maxTokens,
    };

    // 准备 JSON Schema 校验器（如果提供）
    let validator: ValidateFunction<T> | null = null;
    if (outputSchema) {
      validator = this.ajv.compile(outputSchema);
    }

    // 重试循环
    let lastError: Error | null = null;
    for (let attempt = 0; attempt < maxRetries; attempt++) {
      try {
        // 3. 调用 LLM_Client
        let content: string;

        if (streaming && onChunk) {
          // 流式输出模式
          content = await this.streamGeneration(llmRequest, onChunk);
        } else {
          // 完整请求模式
          const response = await this.llmClient.complete(llmRequest);
          content = response.content;
        }

        // 4. 解析响应为结构化数据
        const parsedData = this.parseStructuredOutput<T>(content);

        // 5. JSON Schema 校验（如果提供）
        if (validator) {
          const isValid = validator(parsedData);
          if (!isValid) {
            const errors = validator.errors || [];
            const errorMessages = errors
              .map((err) => `${err.instancePath} ${err.message}`)
              .join('; ');
            throw new Error(
              `JSON Schema validation failed: ${errorMessages}`
            );
          }
        }

        // 成功，返回结果
        return parsedData;
      } catch (error) {
        lastError = error as Error;
        console.warn(
          `Generation attempt ${attempt + 1}/${maxRetries} failed:`,
          error
        );

        // 如果还有重试机会，继续
        if (attempt < maxRetries - 1) {
          continue;
        }
      }
    }

    // 6. 所有重试耗尽，抛出错误
    throw new Error(
      `Generation failed after ${maxRetries} attempts. Last error: ${lastError?.message}`
    );
  }

  /**
   * 流式生成辅助方法
   * 
   * @param request - LLM 请求
   * @param onChunk - 数据块回调
   * @returns Promise<string> - 完整内容
   */
  private async streamGeneration(
    request: LLMRequest,
    onChunk: (chunk: string) => void
  ): Promise<string> {
    let fullContent = '';

    for await (const chunk of this.llmClient.stream(request)) {
      fullContent += chunk;
      onChunk(chunk);
    }

    return fullContent;
  }

  /**
   * 解析结构化输出
   * 
   * 尝试从 LLM 响应中提取 JSON 对象
   * 支持以下格式：
   * 1. 纯 JSON 字符串
   * 2. Markdown 代码块包裹的 JSON（```json ... ```）
   * 3. 混合文本中的 JSON 对象
   * 
   * @param content - LLM 响应内容
   * @returns T - 解析后的结构化数据
   * @throws Error - 解析失败时抛出错误
   */
  private parseStructuredOutput<T>(content: string): T {
    // 尝试直接解析
    try {
      return JSON.parse(content) as T;
    } catch {
      // 继续尝试其他方法
    }

    // 尝试提取 Markdown 代码块中的 JSON
    const codeBlockMatch = content.match(/```(?:json)?\s*([\s\S]*?)```/);
    if (codeBlockMatch) {
      try {
        return JSON.parse(codeBlockMatch[1].trim()) as T;
      } catch {
        // 继续尝试其他方法
      }
    }

    // 尝试提取第一个 JSON 对象（从 { 到匹配的 }）
    const jsonObjectMatch = content.match(/\{[\s\S]*\}/);
    if (jsonObjectMatch) {
      try {
        return JSON.parse(jsonObjectMatch[0]) as T;
      } catch {
        // 继续尝试其他方法
      }
    }

    // 所有方法都失败，抛出错误
    throw new Error(
      `Failed to parse structured output from LLM response. Content: ${content.substring(0, 200)}...`
    );
  }
}
