/**
 * Prompt Template Engine
 * 
 * 接受模板字符串和变量字典，输出最终 Prompt
 * 支持简单的变量替换语法：{{variableName}}
 */

/**
 * 渲染 Prompt 模板
 * 
 * @param template - 模板字符串，使用 {{variableName}} 语法标记变量
 * @param variables - 变量字典，键为变量名，值为替换内容
 * @returns 渲染后的最终 Prompt 字符串
 * 
 * @example
 * ```typescript
 * const template = "Hello {{name}}, you are {{age}} years old.";
 * const variables = { name: "Alice", age: 25 };
 * const result = renderPrompt(template, variables);
 * // result: "Hello Alice, you are 25 years old."
 * ```
 */
export function renderPrompt(
  template: string,
  variables: Record<string, unknown>
): string {
  let result = template;

  // 替换所有 {{variableName}} 格式的变量
  for (const [key, value] of Object.entries(variables)) {
    const placeholder = `{{${key}}}`;
    const replacement = String(value);
    result = result.split(placeholder).join(replacement);
  }

  return result;
}

/**
 * 验证模板中的所有变量是否都已提供
 * 
 * @param template - 模板字符串
 * @param variables - 变量字典
 * @returns 缺失的变量名数组，如果所有变量都已提供则返回空数组
 */
export function validateTemplateVariables(
  template: string,
  variables: Record<string, unknown>
): string[] {
  const variablePattern = /\{\{(\w+)\}\}/g;
  const requiredVariables = new Set<string>();
  
  let match;
  while ((match = variablePattern.exec(template)) !== null) {
    requiredVariables.add(match[1]);
  }

  const missingVariables: string[] = [];
  for (const varName of requiredVariables) {
    if (!(varName in variables)) {
      missingVariables.push(varName);
    }
  }

  return missingVariables;
}
