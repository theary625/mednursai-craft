import { describe, it, expect } from 'vitest';
import {
  assembleTextToImagePrompt,
  defaultTextToImageFields,
  type TextToImageFields,
} from '../textToImage';

describe('assembleTextToImagePrompt', () => {
  it('produces a basic prompt from defaults (no subject)', () => {
    const result = assembleTextToImagePrompt(defaultTextToImageFields);
    expect(result).toContain('Photorealistic');
    expect(result).toContain('Editorial photography');
    // No negative prompt line when empty
    expect(result).not.toContain('Negative prompt:');
  });

  it('builds a complete prompt with all fields', () => {
    const full: TextToImageFields = {
      visualStyle: 'Cinematic',
      customStyle: '',
      quality: 'Photorealistic',
      subject: 'a Cambodian nurse',
      scene: 'a modern hospital',
      composition: 'Close-up',
      mood: 'Dramatic',
      details: 'sharp focus, bokeh background',
      negativePrompt: 'blurry, dark',
      commonExclusions: ['Text/watermarks', 'Distorted faces'],
      aspectRatio: '16:9 (thumbnail/hero)',
      lighting: 'Studio',
      colorPalette: 'Mednurse brand (blue/white)',
      customColorPalette: '',
      targetTool: 'Generic',
    };
    const result = assembleTextToImagePrompt(full);
    expect(result).toContain('Photorealistic, Cinematic');
    expect(result).toContain('a Cambodian nurse in a modern hospital');
    expect(result).toContain('Close-up');
    expect(result).toContain('Studio lighting');
    expect(result).toContain('Dramatic');
    expect(result).toContain('Mednurse brand (blue/white)');
    expect(result).toContain('sharp focus, bokeh background');
    expect(result).toContain('Negative prompt: blurry, dark, Text/watermarks, Distorted faces');
  });

  it('skips empty optional fields without trailing commas', () => {
    const fields: TextToImageFields = {
      ...defaultTextToImageFields,
      subject: 'a nurse',
      mood: '',
      details: '',
      colorPalette: 'No constraint',
    };
    const result = assembleTextToImagePrompt(fields);
    expect(result).not.toContain(', ,');
    expect(result).not.toContain('No constraint');
    expect(result).toContain('a nurse');
  });

  it('uses customStyle when visualStyle is Other', () => {
    const fields: TextToImageFields = {
      ...defaultTextToImageFields,
      visualStyle: 'Other',
      customStyle: 'Ukiyo-e woodblock print',
      subject: 'a temple',
    };
    const result = assembleTextToImagePrompt(fields);
    expect(result).toContain('Ukiyo-e woodblock print');
    expect(result).not.toContain('Other');
  });

  it('uses customColorPalette when colorPalette is Custom', () => {
    const fields: TextToImageFields = {
      ...defaultTextToImageFields,
      subject: 'test',
      colorPalette: 'Custom',
      customColorPalette: 'deep navy and gold',
    };
    const result = assembleTextToImagePrompt(fields);
    expect(result).toContain('deep navy and gold');
    expect(result).not.toContain('Custom');
  });

  it('appends Midjourney suffix correctly', () => {
    const fields: TextToImageFields = {
      ...defaultTextToImageFields,
      subject: 'a nurse',
      aspectRatio: '16:9 (thumbnail/hero)',
      targetTool: 'Midjourney',
      negativePrompt: 'blurry',
      commonExclusions: ['Text/watermarks'],
    };
    const result = assembleTextToImagePrompt(fields);
    expect(result).toContain('--ar 16:9 --v 6.1 --no blurry, Text/watermarks');
  });

  it('appends Ideogram suffix correctly', () => {
    const fields: TextToImageFields = {
      ...defaultTextToImageFields,
      subject: 'a nurse',
      targetTool: 'Ideogram',
      aspectRatio: '1:1 (Instagram square)',
    };
    const result = assembleTextToImagePrompt(fields);
    expect(result).toContain('Aspect ratio: 1:1');
  });

  it('appends Flux suffix correctly', () => {
    const fields: TextToImageFields = {
      ...defaultTextToImageFields,
      subject: 'a nurse',
      targetTool: 'Flux',
      aspectRatio: '9:16 (Reel/Story)',
    };
    const result = assembleTextToImagePrompt(fields);
    expect(result).toContain('--ar 9:16');
  });

  it('appends no suffix for DALL-E and Generic', () => {
    for (const tool of ['DALL-E', 'Generic']) {
      const fields: TextToImageFields = {
        ...defaultTextToImageFields,
        subject: 'a nurse',
        targetTool: tool,
      };
      const result = assembleTextToImagePrompt(fields);
      expect(result).not.toContain('--ar');
      expect(result).not.toContain('Aspect ratio');
    }
  });
});
