import { describe, it, expect } from 'vitest';
import { ScriptStyleManager } from './ScriptStyle';
import { ScriptStyle } from '../types';

describe('ScriptStyleManager', () => {
  it('should have exactly 7 predefined styles', () => {
    const allStyles = ScriptStyleManager.getAllStyleDefinitions();
    expect(allStyles).toHaveLength(7);
  });

  it('should include all required script styles', () => {
    const allStyles = ScriptStyleManager.getAllStyleDefinitions();
    const styleTypes = allStyles.map((s) => s.style);
    
    expect(styleTypes).toContain(ScriptStyle.DETECTIVE);
    expect(styleTypes).toContain(ScriptStyle.DRAMA);
    expect(styleTypes).toContain(ScriptStyle.DISCOVER);
    expect(styleTypes).toContain(ScriptStyle.DESTINY);
    expect(styleTypes).toContain(ScriptStyle.DREAM);
    expect(styleTypes).toContain(ScriptStyle.DIMENSION);
    expect(styleTypes).toContain(ScriptStyle.DEATH);
  });

  it('should return default style as DETECTIVE', () => {
    expect(ScriptStyleManager.getDefaultStyle()).toBe(ScriptStyle.DETECTIVE);
  });

  it('should return style definition for each style', () => {
    const detectiveStyle = ScriptStyleManager.getStyleDefinition(ScriptStyle.DETECTIVE);
    expect(detectiveStyle).toBeDefined();
    expect(detectiveStyle.style).toBe(ScriptStyle.DETECTIVE);
    expect(detectiveStyle.displayName).toBe('正统侦探（悬疑）');
    expect(detectiveStyle.description).toBeTruthy();
    expect(detectiveStyle.promptTemplate).toBeTruthy();
    expect(detectiveStyle.toneKeywords).toBeInstanceOf(Array);
    expect(detectiveStyle.narrativeGuidelines).toBeInstanceOf(Array);
  });

  it('should return prompt template for each style', () => {
    const promptTemplate = ScriptStyleManager.getPromptTemplate(ScriptStyle.DETECTIVE);
    expect(promptTemplate).toBeTruthy();
    expect(typeof promptTemplate).toBe('string');
    expect(promptTemplate.length).toBeGreaterThan(0);
  });

  it('should return tone keywords for each style', () => {
    const toneKeywords = ScriptStyleManager.getToneKeywords(ScriptStyle.DETECTIVE);
    expect(toneKeywords).toBeInstanceOf(Array);
    expect(toneKeywords.length).toBeGreaterThan(0);
    expect(toneKeywords).toContain('冷静');
  });

  it('should return narrative guidelines for each style', () => {
    const guidelines = ScriptStyleManager.getNarrativeGuidelines(ScriptStyle.DETECTIVE);
    expect(guidelines).toBeInstanceOf(Array);
    expect(guidelines.length).toBeGreaterThan(0);
  });

  it('should generate complete style instruction', () => {
    const instruction = ScriptStyleManager.generateStyleInstruction(ScriptStyle.DETECTIVE);
    expect(instruction).toBeTruthy();
    expect(instruction).toContain('正统侦探（悬疑）');
    expect(instruction).toContain('叙事风格');
    expect(instruction).toContain('语气关键词');
    expect(instruction).toContain('叙事指南');
  });

  it('should have detailed definitions for all styles', () => {
    const allStyles = ScriptStyleManager.getAllStyleDefinitions();
    
    allStyles.forEach((styleDef) => {
      expect(styleDef.displayName).toBeTruthy();
      expect(styleDef.description).toBeTruthy();
      expect(styleDef.promptTemplate).toBeTruthy();
      expect(styleDef.toneKeywords.length).toBeGreaterThan(0);
      expect(styleDef.narrativeGuidelines.length).toBeGreaterThan(0);
    });
  });

  it('should have unique display names for each style', () => {
    const allStyles = ScriptStyleManager.getAllStyleDefinitions();
    const displayNames = allStyles.map((s) => s.displayName);
    const uniqueNames = new Set(displayNames);
    expect(uniqueNames.size).toBe(displayNames.length);
  });

  it('should generate different instructions for different styles', () => {
    const detectiveInstruction = ScriptStyleManager.generateStyleInstruction(ScriptStyle.DETECTIVE);
    const dramaInstruction = ScriptStyleManager.generateStyleInstruction(ScriptStyle.DRAMA);
    
    expect(detectiveInstruction).not.toBe(dramaInstruction);
    expect(detectiveInstruction).toContain('正统侦探');
    expect(dramaInstruction).toContain('戏影侦探');
  });
});
