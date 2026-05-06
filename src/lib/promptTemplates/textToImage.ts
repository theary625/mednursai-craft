export interface TextToImageFields {
  // Delegation (Panel 1)
  visualStyle: string;
  styleStrength: string;
  brandVoice: string;

  // Description (Panel 2)
  subject: string;
  scene: string;
  composition: string;
  moodAtmosphere: string;

  // Discernment (Panel 3)
  thingsToExclude: string;
  commonExclusions: string[];
  styleAvoid: string[];

  // Diligence (Panel 4)
  aspectRatio: string;
  lighting: string;
  colorPalette: string;
  quality: string[];
  targetTool: string;
}

export const defaultTextToImageFields: TextToImageFields = {
  visualStyle: 'Editorial photography',
  styleStrength: 'Moderate',
  brandVoice: 'None',
  subject: '',
  scene: '',
  composition: 'Medium shot',
  moodAtmosphere: '',
  thingsToExclude: '',
  commonExclusions: [],
  styleAvoid: [],
  aspectRatio: '1:1 (Instagram square)',
  lighting: 'Natural',
  colorPalette: 'No constraint',
  quality: ['Photorealistic', 'Sharp focus'],
  targetTool: 'Midjourney',
};

export const VISUAL_STYLES = [
  'Editorial photography',
  'Cinematic',
  '3D render',
  'Flat design',
  'Medical infographic',
  "Children's book illustration",
  'Anime/manga',
  'Vintage/retro',
  'Digital art',
  'Other',
];

export const STYLE_STRENGTHS = ['Subtle', 'Moderate', 'Strong'];

export const BRAND_VOICES = [
  'None',
  'Mednurse (professional, caring)',
  'Clinical / academic',
  'Playful / friendly',
];

export const COMPOSITIONS = [
  'Close-up',
  'Medium shot',
  'Wide shot',
  'Overhead/bird\'s eye',
  'Low angle',
  'Profile/side',
  'Full body',
  'Centered/symmetrical',
];

export const MOOD_ATMOSPHERES = [
  'Warm & inviting',
  'Clinical & clean',
  'Dramatic',
  'Peaceful',
  'Energetic',
  'Solemn',
  'Hopeful',
  'Playful',
];

export const COMMON_EXCLUSIONS = [
  'Text/watermarks',
  'Blurry/low quality',
  'Extra limbs/fingers',
  'Distorted faces',
  'NSFW content',
  'Brand logos',
  'Low resolution',
];

export const STYLE_AVOIDS = [
  'Cartoon style',
  'Overly saturated colors',
  'Dark/gritty aesthetic',
  'Abstract/surreal',
  'Minimalist',
];

export const ASPECT_RATIOS = [
  { value: '1:1 (Instagram square)', label: '1:1', ratio: '1:1' },
  { value: '9:16 (Reel/Story)', label: '9:16', ratio: '9:16' },
  { value: '16:9 (thumbnail/hero)', label: '16:9', ratio: '16:9' },
  { value: '4:5 (IG portrait)', label: '4:5', ratio: '4:5' },
  { value: '3:2 (photography)', label: '3:2', ratio: '3:2' },
];

export const LIGHTING_OPTIONS = [
  'Natural',
  'Golden hour',
  'Studio',
  'Dramatic',
  'Soft/diffused',
  'Backlit',
  'Neon/glow',
  'Overcast',
];

export const COLOR_PALETTES = [
  'No constraint',
  'Mednurse brand (blue/white)',
  'Warm earth tones',
  'Cool clinical',
  'Pastel',
  'Monochrome',
  'High contrast',
  'Custom',
];

export const QUALITY_OPTIONS = [
  'Photorealistic',
  'Sharp focus',
  'Illustration',
  'Vector',
  'Watercolor',
  'Digital painting',
];

export const TARGET_TOOLS = [
  'Midjourney',
  'Ideogram',
  'DALL-E 3',
  'Flux',
  'Imagen',
  'Generic',
];

/**
 * Extract the short ratio string (e.g. "16:9") from the full aspect ratio value.
 */
function extractRatio(aspectRatio: string): string {
  const match = ASPECT_RATIOS.find(a => a.value === aspectRatio);
  return match?.ratio || aspectRatio.split(' ')[0] || '1:1';
}

/**
 * Merge all exclusion sources into a single deduplicated list.
 */
function mergeExclusions(fields: TextToImageFields): string[] {
  const items: string[] = [];
  if (fields.thingsToExclude?.trim()) {
    items.push(...fields.thingsToExclude.split(',').map(s => s.trim()).filter(Boolean));
  }
  for (const ex of fields.commonExclusions) {
    if (!items.includes(ex)) items.push(ex);
  }
  for (const sa of fields.styleAvoid) {
    if (!items.includes(sa)) items.push(sa);
  }
  return items;
}

/**
 * Build tool-specific suffix lines.
 */
function buildToolSuffix(targetTool: string, aspectRatio: string, exclusions: string[]): string {
  const ratio = extractRatio(aspectRatio);

  if (targetTool === 'Midjourney') {
    let suffix = `--ar ${ratio} --v 6`;
    if (exclusions.length > 0) {
      suffix += ` --no ${exclusions.join(', ')}`;
    }
    return suffix;
  }

  // All other tools: Aspect ratio line + optional Avoid line
  let suffix = `Aspect ratio: ${ratio}`;
  if (exclusions.length > 0) {
    suffix += `\nAvoid: ${exclusions.join(', ')}`;
  }
  return suffix;
}

import type { BrandPreset } from './marketing';
export type { BrandPreset };

export function assembleTextToImagePrompt(fields: TextToImageFields, preset?: BrandPreset): string {
  const parts: string[] = [];

  // Quality tags
  if (fields.quality && fields.quality.length > 0) {
    parts.push(fields.quality.join(', '));
  }

  // Visual style
  const style = fields.visualStyle === 'Other' ? '' : fields.visualStyle;
  if (style) parts.push(style);

  // Style strength
  if (fields.styleStrength === 'Strong') parts.push('highly stylized');
  else if (fields.styleStrength === 'Subtle') parts.push('subtle style');

  // Brand voice — use preset name as style descriptor when available
  if (fields.brandVoice && fields.brandVoice !== 'None') {
    if (preset) {
      parts.push(preset.name);
    } else {
      parts.push(fields.brandVoice);
    }
  }

  // Subject + scene
  if (fields.subject) {
    if (fields.scene) {
      parts.push(`${fields.subject} in ${fields.scene}`);
    } else {
      parts.push(fields.subject);
    }
  }

  // Composition
  if (fields.composition) parts.push(fields.composition);

  // Lighting
  if (fields.lighting) parts.push(`${fields.lighting} lighting`);

  // Mood / atmosphere
  if (fields.moodAtmosphere) parts.push(fields.moodAtmosphere);

  // Color palette
  if (fields.colorPalette && fields.colorPalette !== 'No constraint' && fields.colorPalette !== 'Custom') {
    parts.push(fields.colorPalette);
  }

  const mainPrompt = parts.join(', ');

  // Merged exclusions
  const exclusions = mergeExclusions(fields);

  // Tool suffix
  const toolSuffix = buildToolSuffix(fields.targetTool, fields.aspectRatio, exclusions);
  const toolLine = toolSuffix ? `\n\n${toolSuffix}` : '';

  return mainPrompt + toolLine;
}

/**
 * Get tool-specific helper text for the prompt panel.
 */
export function getToolHelperText(targetTool: string): string {
  switch (targetTool) {
    case 'Midjourney':
      return 'Paste this into Midjourney with /imagine';
    case 'Ideogram':
      return "Paste this into Ideogram's text input";
    case 'DALL-E 3':
      return "Paste this into DALL-E's prompt field";
    case 'Flux':
      return "Paste this into Flux's prompt input";
    case 'Imagen':
      return 'Paste this into Google AI Studio';
    case 'Generic':
    default:
      return 'Copy and paste into your image generation tool';
  }
}

/**
 * Get the URL to open in the target tool, or null if copy-only.
 */
export function getToolUrl(targetTool: string, prompt: string): { url: string | null; copyFirst: boolean } {
  const encoded = encodeURIComponent(prompt);
  switch (targetTool) {
    case 'Midjourney':
      return { url: `https://www.midjourney.com/imagine?prompt=${encoded}`, copyFirst: false };
    case 'DALL-E 3':
      return { url: `https://chat.openai.com/?prompt=${encoded}`, copyFirst: false };
    case 'Imagen':
      return { url: 'https://aistudio.google.com/', copyFirst: true };
    case 'Ideogram':
      return { url: 'https://ideogram.ai/', copyFirst: true };
    case 'Flux':
      return { url: 'https://fluxpro.ai/', copyFirst: true };
    case 'Generic':
    default:
      return { url: null, copyFirst: true };
  }
}

/**
 * Get CSS aspect-ratio value from the field value.
 */
export function getAspectRatioCss(aspectRatio: string): string {
  const ratio = extractRatio(aspectRatio);
  const [w, h] = ratio.split(':').map(Number);
  if (w && h) return `${w}/${h}`;
  return '1/1';
}
