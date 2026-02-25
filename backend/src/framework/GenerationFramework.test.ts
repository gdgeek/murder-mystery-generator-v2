/**
 * Generation Framework Tests
 * 
 * 测试 Generation Framework 的核心功能
 */

import { describe, it, expect, vi } from 'vitest';
import { DefaultGenerationFramework } from './GenerationFramework';
import { LLMClient, LLMRequest, LLMResponse } from '../llm/LLMClient';
import { JSONSchemaType } from 'ajv';

// Mock LLM Client
class MockLLMClient implements LLMClient {
  constructor(private mockResponse: string) {}

  async complete(request: LLMRequest): Promise<LLMResponse> {
    return {
      content: this.mockResponse,
      usage: {
        promptTokens: 100,
        completionTokens: 50,
      },
    };
  }

  async *stream(request: LLMRequest): AsyncIterable<string> {
    const chunks = this.mockResponse.split(' ');
    for (const chunk of chunks) {
      yield chunk + ' ';
    }
  }
}

describe('GenerationFramework', () => {
  describe('Prompt Template Rendering', () => {
    it('should render prompt template with variables', async () => {
      const mockResponse = JSON.stringify({ name: 'Alice', age: 25 });
      const mockClient = new MockLLMClient(mockResponse);
      const framework = new DefaultGenerationFramework(mockClient);

      interface TestOutput {
        name: string;
        age: number;
      }

      const result = await framework.generate<TestOutput>({
        promptTemplate: 'Generate a person named {{name}} who is {{age}} years old.',
        variables: { name: 'Alice', age: 25 },
      });

      expect(result).toEqual({ name: 'Alice', age: 25 });
    });

    it('should throw error when template variables are missing', async () => {
      const mockClient = new MockLLMClient('{}');
      const framework = new DefaultGenerationFramework(mockClient);

      await expect(
        framework.generate({
          promptTemplate: 'Hello {{name}}, you are {{age}} years old.',
          variables: { name: 'Alice' }, // missing 'age'
        })
      ).rejects.toThrow('Missing template variables: age');
    });
  });

  describe('JSON Parsing', () => {
    it('should parse pure JSON response', async () => {
      const mockResponse = JSON.stringify({ value: 42 });
      const mockClient = new MockLLMClient(mockResponse);
      const framework = new DefaultGenerationFramework(mockClient);

      const result = await framework.generate<{ value: number }>({
        promptTemplate: 'Generate a number',
        variables: {},
      });

      expect(result).toEqual({ value: 42 });
    });

    it('should parse JSON from markdown code block', async () => {
      const mockResponse = '```json\n{"value": 42}\n```';
      const mockClient = new MockLLMClient(mockResponse);
      const framework = new DefaultGenerationFramework(mockClient);

      const result = await framework.generate<{ value: number }>({
        promptTemplate: 'Generate a number',
        variables: {},
      });

      expect(result).toEqual({ value: 42 });
    });

    it('should extract JSON from mixed text', async () => {
      const mockResponse = 'Here is the result: {"value": 42} and some more text';
      const mockClient = new MockLLMClient(mockResponse);
      const framework = new DefaultGenerationFramework(mockClient);

      const result = await framework.generate<{ value: number }>({
        promptTemplate: 'Generate a number',
        variables: {},
      });

      expect(result).toEqual({ value: 42 });
    });
  });

  describe('JSON Schema Validation', () => {
    it('should validate output against JSON schema', async () => {
      const mockResponse = JSON.stringify({ name: 'Alice', age: 25 });
      const mockClient = new MockLLMClient(mockResponse);
      const framework = new DefaultGenerationFramework(mockClient);

      interface Person {
        name: string;
        age: number;
      }

      const schema: JSONSchemaType<Person> = {
        type: 'object',
        properties: {
          name: { type: 'string' },
          age: { type: 'number' },
        },
        required: ['name', 'age'],
        additionalProperties: false,
      };

      const result = await framework.generate<Person>({
        promptTemplate: 'Generate a person',
        variables: {},
        outputSchema: schema,
      });

      expect(result).toEqual({ name: 'Alice', age: 25 });
    });

    it('should retry when schema validation fails', async () => {
      let callCount = 0;
      const mockClient: LLMClient = {
        async complete(request: LLMRequest): Promise<LLMResponse> {
          callCount++;
          // First call returns invalid data, second call returns valid data
          const content = callCount === 1
            ? JSON.stringify({ name: 'Alice' }) // missing 'age'
            : JSON.stringify({ name: 'Alice', age: 25 });
          
          return {
            content,
            usage: { promptTokens: 100, completionTokens: 50 },
          };
        },
        async *stream(request: LLMRequest): AsyncIterable<string> {
          yield '{}';
        },
      };

      const framework = new DefaultGenerationFramework(mockClient);

      interface Person {
        name: string;
        age: number;
      }

      const schema: JSONSchemaType<Person> = {
        type: 'object',
        properties: {
          name: { type: 'string' },
          age: { type: 'number' },
        },
        required: ['name', 'age'],
        additionalProperties: false,
      };

      const result = await framework.generate<Person>({
        promptTemplate: 'Generate a person',
        variables: {},
        outputSchema: schema,
        maxRetries: 3,
      });

      expect(result).toEqual({ name: 'Alice', age: 25 });
      expect(callCount).toBe(2); // Should have retried once
    });

    it('should throw error after max retries exhausted', async () => {
      const mockResponse = JSON.stringify({ name: 'Alice' }); // always missing 'age'
      const mockClient = new MockLLMClient(mockResponse);
      const framework = new DefaultGenerationFramework(mockClient);

      interface Person {
        name: string;
        age: number;
      }

      const schema: JSONSchemaType<Person> = {
        type: 'object',
        properties: {
          name: { type: 'string' },
          age: { type: 'number' },
        },
        required: ['name', 'age'],
        additionalProperties: false,
      };

      await expect(
        framework.generate<Person>({
          promptTemplate: 'Generate a person',
          variables: {},
          outputSchema: schema,
          maxRetries: 2,
        })
      ).rejects.toThrow('Generation failed after 2 attempts');
    });
  });

  describe('Streaming Mode', () => {
    it('should support streaming output with onChunk callback', async () => {
      const mockResponse = JSON.stringify({ value: 42 });
      const mockClient = new MockLLMClient(mockResponse);
      const framework = new DefaultGenerationFramework(mockClient);

      const chunks: string[] = [];
      const result = await framework.generate<{ value: number }>({
        promptTemplate: 'Generate a number',
        variables: {},
        streaming: true,
        onChunk: (chunk) => chunks.push(chunk),
      });

      expect(result).toEqual({ value: 42 });
      expect(chunks.length).toBeGreaterThan(0);
      expect(chunks.join('')).toContain('42');
    });
  });
});
