import { describe, it, expect } from 'vitest';
import {
  assembleTextToImagePrompt,
  defaultTextToImageFields,
  getToolUrl,
  type TextToImageFields,
  VISUAL_STYLES,
  COMPOSITIONS,
  COMMON_EXCLUSIONS,
  STYLE_AVOIDS,
  ASPECT_RATIOS,
  LIGHTING_OPTIONS,
  COLOR_PALETTES,
  QUALITY_OPTIONS,
  TARGET_TOOLS,
} from '../textToImage';
import type { BrandPreset } from '../marketing';

describe('constant array counts', () => {
  it('has exactly 10 visual styles (incl. Other)', () => expect(VISUAL_STYLES).toHaveLength(10));
  it('has exactly 8 compositions', () => expect(COMPOSITIONS).toHaveLength(8));
  it('has exactly 7 common exclusions', () => expect(COMMON_EXCLUSIONS).toHaveLength(7));
  it('has exactly 5 style avoids', () => expect(STYLE_AVOIDS).toHaveLength(5));
  it('has exactly 5 aspect ratios', () => expect(ASPECT_RATIOS).toHaveLength(5));
  it('has exactly 8 lighting options', () => expect(LIGHTING_OPTIONS).toHaveLength(8));
  it('has exactly 8 color palettes (incl. Custom)', () => expect(COLOR_PALETTES).toHaveLength(8));
  it('has exactly 6 quality options', () => expect(QUALITY_OPTIONS).toHaveLength(6));
  it('has exactly 6 target tools', () => expect(TARGET_TOOLS).toHaveLength(6));
});

describe('assembleTextToImagePrompt', () => {
  it('produces a valid prompt from defaults with no double commas', () => {
    const result = assembleTextToImagePrompt(defaultTextToImageFields);
    expect(result).toContain('Photorealistic');
    expect(result).not.toContain(', ,');
    expect(result).not.toMatch(/,\s*$/m);
  });

  it('skips empty scene (no "in" segment)', () => {
    const f: TextToImageFields = { ...defaultTextToImageFields, subject: 'a nurse', scene: '' };
    const result = assembleTextToImagePrompt(f);
    expect(result).toContain('a nurse');
    expect(result).not.toContain(' in ');
  });

  it('skips empty moodAtmosphere', () => {
    const f: TextToImageFields = { ...defaultTextToImageFields, subject: 'a nurse', moodAtmosphere: '' };
    const result = assembleTextToImagePrompt(f);
    expect(result).not.toContain(', ,');
  });

  it('skips brandVoice=None', () => {
    const f: TextToImageFields = { ...defaultTextToImageFields, subject: 'a nurse', brandVoice: 'None' };
    const result = assembleTextToImagePrompt(f);
    expect(result).not.toContain('None');
  });

  it('includes brandVoice when set', () => {
    const f: TextToImageFields = { ...defaultTextToImageFields, subject: 'a nurse', brandVoice: 'Clinical / academic' };
    const result = assembleTextToImagePrompt(f);
    expect(result).toContain('Clinical / academic');
  });

  it('styleStrength=Strong appends "highly stylized"', () => {
    const f: TextToImageFields = { ...defaultTextToImageFields, subject: 'a nurse', styleStrength: 'Strong' };
    const result = assembleTextToImagePrompt(f);
    expect(result).toContain('highly stylized');
  });

  it('styleStrength=Subtle appends "subtle style"', () => {
    const f: TextToImageFields = { ...defaultTextToImageFields, subject: 'a nurse', styleStrength: 'Subtle' };
    const result = assembleTextToImagePrompt(f);
    expect(result).toContain('subtle style');
  });

  it('styleStrength=Moderate appends nothing extra', () => {
    const f: TextToImageFields = { ...defaultTextToImageFields, subject: 'a nurse', styleStrength: 'Moderate' };
    const result = assembleTextToImagePrompt(f);
    expect(result).not.toContain('stylized');
    expect(result).not.toContain('subtle style');
  });

  it('skips empty quality array', () => {
    const f: TextToImageFields = { ...defaultTextToImageFields, subject: 'test', quality: [] };
    const result = assembleTextToImagePrompt(f);
    expect(result).not.toMatch(/^,/);
  });
});

describe('tool-specific suffixes', () => {
  it('Midjourney: --ar --v 6 --no when exclusions exist', () => {
    const f: TextToImageFields = {
      ...defaultTextToImageFields,
      subject: 'a nurse',
      targetTool: 'Midjourney',
      aspectRatio: '16:9 (thumbnail/hero)',
      thingsToExclude: 'blurry',
      commonExclusions: ['Text/watermarks'],
      styleAvoid: [],
    };
    const result = assembleTextToImagePrompt(f);
    expect(result).toContain('--ar 16:9 --v 6 --no blurry, Text/watermarks');
  });

  it('Midjourney: no --no when no exclusions', () => {
    const f: TextToImageFields = {
      ...defaultTextToImageFields,
      subject: 'a nurse',
      targetTool: 'Midjourney',
      thingsToExclude: '',
      commonExclusions: [],
      styleAvoid: [],
    };
    const result = assembleTextToImagePrompt(f);
    expect(result).toContain('--ar');
    expect(result).not.toContain('--no');
  });

  for (const tool of ['Ideogram', 'Flux', 'DALL-E 3', 'Imagen', 'Generic']) {
    it(`${tool}: uses "Aspect ratio:" format`, () => {
      const f: TextToImageFields = {
        ...defaultTextToImageFields,
        subject: 'a nurse',
        targetTool: tool,
        aspectRatio: '9:16 (Reel/Story)',
      };
      const result = assembleTextToImagePrompt(f);
      expect(result).toContain('Aspect ratio: 9:16');
    });

    it(`${tool}: includes "Avoid:" only when exclusions exist`, () => {
      const f: TextToImageFields = {
        ...defaultTextToImageFields,
        subject: 'a nurse',
        targetTool: tool,
        thingsToExclude: 'dark',
        commonExclusions: ['Blurry/low quality'],
        styleAvoid: ['Cartoon style'],
      };
      const result = assembleTextToImagePrompt(f);
      expect(result).toContain('Avoid: dark, Blurry/low quality, Cartoon style');
    });
  }

  it('combined exclusions deduplicates repeats', () => {
    const f: TextToImageFields = {
      ...defaultTextToImageFields,
      subject: 'test',
      targetTool: 'Ideogram',
      thingsToExclude: 'blurry',
      commonExclusions: ['blurry', 'Text/watermarks'],
      styleAvoid: ['Cartoon style'],
    };
    const result = assembleTextToImagePrompt(f);
    // "blurry" should appear only once
    const avoidLine = result.split('Avoid: ')[1];
    const items = avoidLine.split(', ');
    expect(items.filter(i => i === 'blurry')).toHaveLength(1);
  });
});

describe('getToolUrl', () => {
  it('Midjourney URL includes encoded prompt', () => {
    const { url, copyFirst } = getToolUrl('Midjourney', 'a nurse');
    expect(url).toContain('midjourney.com/imagine?prompt=');
    expect(copyFirst).toBe(false);
  });

  it('DALL-E 3 URL includes encoded prompt', () => {
    const { url, copyFirst } = getToolUrl('DALL-E 3', 'a nurse');
    expect(url).toContain('chat.openai.com/?prompt=');
    expect(copyFirst).toBe(false);
  });

  it('Imagen copies first and opens aistudio', () => {
    const { url, copyFirst } = getToolUrl('Imagen', 'a nurse');
    expect(url).toContain('aistudio.google.com');
    expect(copyFirst).toBe(true);
  });

  it('Ideogram copies first and opens ideogram.ai', () => {
    const { url, copyFirst } = getToolUrl('Ideogram', 'a nurse');
    expect(url).toContain('ideogram.ai');
    expect(copyFirst).toBe(true);
  });

  it('Flux copies first and opens fluxpro.ai', () => {
    const { url, copyFirst } = getToolUrl('Flux', 'a nurse');
    expect(url).toContain('fluxpro.ai');
    expect(copyFirst).toBe(true);
  });

  it('Generic has no URL, just copy', () => {
    const { url, copyFirst } = getToolUrl('Generic', 'a nurse');
    expect(url).toBeNull();
    expect(copyFirst).toBe(true);
  });
});

describe('assembleTextToImagePrompt with BrandPreset', () => {
  const preset: BrandPreset = {
    name: 'Mednurse Professional',
    tone_guidance: 'Clinical and caring',
  };

  it('uses preset name as style descriptor when brandVoice is set', () => {
    const fields: TextToImageFields = {
      ...defaultTextToImageFields,
      brandVoice: 'Mednurse Professional',
      subject: 'a nurse',
    };
    const result = assembleTextToImagePrompt(fields, preset);
    expect(result).toContain('Mednurse Professional');
  });

  it('does not include brand voice when set to None', () => {
    const fields: TextToImageFields = {
      ...defaultTextToImageFields,
      brandVoice: 'None',
      subject: 'a nurse',
    };
    const result = assembleTextToImagePrompt(fields, preset);
    expect(result).not.toContain('Mednurse Professional');
  });

  it('uses raw brandVoice string when no preset provided', () => {
    const fields: TextToImageFields = {
      ...defaultTextToImageFields,
      brandVoice: 'Custom Voice',
      subject: 'a nurse',
    };
    const result = assembleTextToImagePrompt(fields);
    expect(result).toContain('Custom Voice');
  });
});
