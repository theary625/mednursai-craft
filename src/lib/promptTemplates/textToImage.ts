export interface TextToImageFields {
  // Delegation (Panel 1)
  visualStyle: string;
  customStyle: string;
  quality: string;

  // Description (Panel 2)
  subject: string;
  scene: string;
  composition: string;
  mood: string;
  details: string;

  // Discernment (Panel 3)
  negativePrompt: string;
  commonExclusions: string[];

  // Diligence (Panel 4)
  aspectRatio: string;
  lighting: string;
  colorPalette: string;
  customColorPalette: string;
  targetTool: string;
}

export const defaultTextToImageFields: TextToImageFields = {
  visualStyle: 'Editorial photography',
  customStyle: '',
  quality: 'Photorealistic',
  subject: '',
  scene: '',
  composition: 'Medium shot',
  mood: '',
  details: '',
  negativePrompt: '',
  commonExclusions: [],
  aspectRatio: '16:9 (thumbnail/hero)',
  lighting: 'Natural',
  colorPalette: 'No constraint',
  customColorPalette: '',
  targetTool: 'Generic',
};

export const VISUAL_STYLES = [
  'Editorial photography',
  "Children's book illustration",
  'Medical infographic',
  '3D render',
  'Flat design',
  'Anime/manga',
  'Vintage/retro',
  'Cinematic',
  'Other',
];

export const QUALITY_TYPES = [
  'Photorealistic',
  'Illustration',
  'Vector',
  'Watercolor',
  'Digital painting',
];

export const COMPOSITIONS = [
  'Close-up',
  'Medium shot',
  'Wide shot',
  'Overhead/bird\'s eye',
  'Low angle',
  'Profile/side',
  'Full body',
];

export const MOODS = [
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

export const TARGET_TOOLS = [
  'Generic',
  'Midjourney',
  'Ideogram',
  'DALL-E',
  'Flux',
];

/**
 * Extract the short ratio string (e.g. "16:9") from the full aspect ratio value.
 */
function extractRatio(aspectRatio: string): string {
  const match = ASPECT_RATIOS.find(a => a.value === aspectRatio);
  return match?.ratio || aspectRatio.split(' ')[0] || '16:9';
}

/**
 * Build tool-specific suffix lines.
 */
function buildToolSuffix(targetTool: string, aspectRatio: string, negativeItems: string[]): string {
  const ratio = extractRatio(aspectRatio);

  switch (targetTool) {
    case 'Midjourney': {
      let suffix = `--ar ${ratio} --v 6.1`;
      if (negativeItems.length > 0) {
        suffix += ` --no ${negativeItems.join(', ')}`;
      }
      return suffix;
    }
    case 'Ideogram':
      return `Aspect ratio: ${ratio}`;
    case 'Flux':
      return `--ar ${ratio}`;
    case 'DALL-E':
    case 'Generic':
    default:
      return '';
  }
}

export function assembleTextToImagePrompt(fields: TextToImageFields): string {
  const parts: string[] = [];

  // Style + quality
  const style = fields.visualStyle === 'Other' && fields.customStyle
    ? fields.customStyle
    : fields.visualStyle;
  if (fields.quality) parts.push(fields.quality);
  if (style) parts.push(style);

  // Subject (required)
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

  // Mood
  if (fields.mood) parts.push(fields.mood);

  // Color palette
  const palette = fields.colorPalette === 'Custom' && fields.customColorPalette
    ? fields.customColorPalette
    : fields.colorPalette;
  if (palette && palette !== 'No constraint') parts.push(palette);

  // Extra details
  if (fields.details) parts.push(fields.details);

  const mainPrompt = parts.join(', ');

  // Negative prompt
  const negativeItems: string[] = [];
  if (fields.negativePrompt) negativeItems.push(fields.negativePrompt);
  if (fields.commonExclusions.length > 0) {
    negativeItems.push(...fields.commonExclusions);
  }
  const negativeLine = negativeItems.length > 0
    ? `\n\nNegative prompt: ${negativeItems.join(', ')}`
    : '';

  // Tool suffix
  const toolSuffix = buildToolSuffix(fields.targetTool, fields.aspectRatio, negativeItems);
  const toolLine = toolSuffix ? `\n\n${toolSuffix}` : '';

  return mainPrompt + negativeLine + toolLine;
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
    case 'DALL-E':
      return "Paste this into DALL-E's prompt field";
    case 'Flux':
      return "Paste this into Flux's prompt input";
    case 'Generic':
    default:
      return 'Copy and paste into your image generation tool';
  }
}

/**
 * Get CSS aspect-ratio value from the field value.
 */
export function getAspectRatioCss(aspectRatio: string): string {
  const ratio = extractRatio(aspectRatio);
  const [w, h] = ratio.split(':').map(Number);
  if (w && h) return `${w}/${h}`;
  return '16/9';
}
