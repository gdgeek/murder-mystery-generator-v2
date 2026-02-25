/**
 * Example usage of ScriptStyleManager
 * 
 * This file demonstrates how to use the script style system
 * to apply different narrative styles to generated content.
 */

import { ScriptStyleManager } from './ScriptStyle';
import { ScriptStyle } from '../types';

// Example 1: Browse all available styles
console.log('=== All Available Script Styles ===');
const allStyles = ScriptStyleManager.getAllStyleDefinitions();
allStyles.forEach((style) => {
  console.log(`\n${style.displayName}`);
  console.log(`描述: ${style.description}`);
  console.log(`语气关键词: ${style.toneKeywords.join('、')}`);
});

// Example 2: Get default style
console.log('\n\n=== Default Style ===');
const defaultStyle = ScriptStyleManager.getDefaultStyle();
console.log(`Default: ${defaultStyle}`);

// Example 3: Generate style instruction for LLM
console.log('\n\n=== Style Instruction for DETECTIVE ===');
const detectiveInstruction = ScriptStyleManager.generateStyleInstruction(ScriptStyle.DETECTIVE);
console.log(detectiveInstruction);

// Example 4: Compare different styles
console.log('\n\n=== Style Comparison ===');
const styles = [ScriptStyle.DETECTIVE, ScriptStyle.DRAMA, ScriptStyle.DEATH];
styles.forEach((style) => {
  const def = ScriptStyleManager.getStyleDefinition(style);
  console.log(`\n${def.displayName}:`);
  console.log(`  语气: ${def.toneKeywords.slice(0, 3).join('、')}`);
  console.log(`  指南: ${def.narrativeGuidelines[0]}`);
});

// Example 5: Get prompt template for a specific style
console.log('\n\n=== Prompt Template for DREAM Style ===');
const dreamPrompt = ScriptStyleManager.getPromptTemplate(ScriptStyle.DREAM);
console.log(dreamPrompt);
