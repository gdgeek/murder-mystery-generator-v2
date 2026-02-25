/**
 * Prompt Template Tests
 * 
 * 测试 Prompt 模板引擎的变量替换功能
 */

import { describe, it, expect } from 'vitest';
import { renderPrompt, validateTemplateVariables } from './PromptTemplate';

describe('PromptTemplate', () => {
  describe('renderPrompt', () => {
    it('should replace single variable', () => {
      const template = 'Hello {{name}}!';
      const variables = { name: 'Alice' };
      const result = renderPrompt(template, variables);
      expect(result).toBe('Hello Alice!');
    });

    it('should replace multiple variables', () => {
      const template = 'Hello {{name}}, you are {{age}} years old.';
      const variables = { name: 'Alice', age: 25 };
      const result = renderPrompt(template, variables);
      expect(result).toBe('Hello Alice, you are 25 years old.');
    });

    it('should replace same variable multiple times', () => {
      const template = '{{name}} said: "My name is {{name}}"';
      const variables = { name: 'Alice' };
      const result = renderPrompt(template, variables);
      expect(result).toBe('Alice said: "My name is Alice"');
    });

    it('should handle empty template', () => {
      const template = '';
      const variables = { name: 'Alice' };
      const result = renderPrompt(template, variables);
      expect(result).toBe('');
    });

    it('should handle template with no variables', () => {
      const template = 'Hello World!';
      const variables = {};
      const result = renderPrompt(template, variables);
      expect(result).toBe('Hello World!');
    });

    it('should convert non-string values to strings', () => {
      const template = 'Value: {{value}}, Flag: {{flag}}, Null: {{null}}';
      const variables = { value: 42, flag: true, null: null };
      const result = renderPrompt(template, variables);
      expect(result).toBe('Value: 42, Flag: true, Null: null');
    });

    it('should handle complex objects by converting to string', () => {
      const template = 'Object: {{obj}}';
      const variables = { obj: { key: 'value' } };
      const result = renderPrompt(template, variables);
      expect(result).toBe('Object: [object Object]');
    });

    it('should leave undefined variables as-is', () => {
      const template = 'Hello {{name}}, you are {{age}} years old.';
      const variables = { name: 'Alice' }; // missing 'age'
      const result = renderPrompt(template, variables);
      expect(result).toBe('Hello Alice, you are {{age}} years old.');
    });
  });

  describe('validateTemplateVariables', () => {
    it('should return empty array when all variables are provided', () => {
      const template = 'Hello {{name}}, you are {{age}} years old.';
      const variables = { name: 'Alice', age: 25 };
      const missing = validateTemplateVariables(template, variables);
      expect(missing).toEqual([]);
    });

    it('should return missing variable names', () => {
      const template = 'Hello {{name}}, you are {{age}} years old.';
      const variables = { name: 'Alice' }; // missing 'age'
      const missing = validateTemplateVariables(template, variables);
      expect(missing).toEqual(['age']);
    });

    it('should return multiple missing variable names', () => {
      const template = 'Hello {{name}}, you are {{age}} years old from {{city}}.';
      const variables = { name: 'Alice' }; // missing 'age' and 'city'
      const missing = validateTemplateVariables(template, variables);
      expect(missing).toEqual(['age', 'city']);
    });

    it('should handle template with no variables', () => {
      const template = 'Hello World!';
      const variables = {};
      const missing = validateTemplateVariables(template, variables);
      expect(missing).toEqual([]);
    });

    it('should handle empty template', () => {
      const template = '';
      const variables = {};
      const missing = validateTemplateVariables(template, variables);
      expect(missing).toEqual([]);
    });

    it('should not report duplicate missing variables', () => {
      const template = '{{name}} said: "My name is {{name}}" and {{age}}';
      const variables = {}; // missing both 'name' and 'age'
      const missing = validateTemplateVariables(template, variables);
      expect(missing).toEqual(['name', 'age']);
    });

    it('should ignore extra variables not in template', () => {
      const template = 'Hello {{name}}!';
      const variables = { name: 'Alice', age: 25, city: 'NYC' };
      const missing = validateTemplateVariables(template, variables);
      expect(missing).toEqual([]);
    });
  });
});
