export interface MarketingFields {
  role: string;
  experience: string;
  brandVoice: string;
  topic: string;
  audience: string;
  goal: string;
  keyMessage: string;
  background: string;
  avoid: string;
  toneRestrictions: string[];
  complianceFlags: string[];
  format: string;
  length: string;
  tone: string[];
  language: string;
  cta: string;
  variations: number;
}

export const defaultMarketingFields: MarketingFields = {
  role: 'Copywriter',
  experience: 'Senior',
  brandVoice: '',
  topic: '',
  audience: '',
  goal: '',
  keyMessage: '',
  background: '',
  avoid: '',
  toneRestrictions: [],
  complianceFlags: [],
  format: '',
  length: '',
  tone: [],
  language: '',
  cta: '',
  variations: 1,
};

export const MARKETING_ROLES = [
  'Brand Strategist',
  'Copywriter',
  'Social Media Manager',
  'Performance Marketer',
  'Content Creator',
];

export const MARKETING_GOALS = [
  'Awareness',
  'Engagement',
  'Lead generation',
  'Course enrollment',
  'Education',
  'Brand trust',
  'Other',
];

export const MARKETING_FORMATS = [
  'Facebook post',
  'Instagram caption',
  'Instagram Reel script',
  'TikTok caption',
  'TikTok script',
  'LinkedIn post',
  'X/Twitter post',
  'Telegram broadcast',
  'YouTube description',
];

export const MARKETING_LENGTHS = [
  { value: 'Very short (<50 words)', label: 'Very short' },
  { value: 'Short (50–100 words)', label: 'Short' },
  { value: 'Medium (100–200 words)', label: 'Medium' },
  { value: 'Long (200+ words)', label: 'Long' },
];

export const MARKETING_TONES = [
  'Professional',
  'Friendly',
  'Urgent',
  'Inspiring',
  'Educational',
  'Empathetic',
  'Confident',
];

export const MARKETING_LANGUAGES = [
  'Khmer',
  'English',
  'Bilingual side-by-side',
  'Khmer with English medical terms in parentheses',
];

export const TONE_RESTRICTIONS = [
  'No slang',
  'No emojis',
  'No hype/exaggeration',
  'No medical jargon',
  'No English-only words',
];

export const COMPLIANCE_FLAGS = [
  'Add medical disclaimer footer',
  'No diagnostic claims',
  'No specific drug names or doses',
];

export interface BrandPreset {
  name: string;
  description?: string | null;
  tone_guidance?: string | null;
  example_phrases?: string[] | null;
  things_to_avoid?: string | null;
  role_guidance?: string | null;
}

export function assembleMarketingPrompt(fields: MarketingFields, preset?: BrandPreset): string {
  const lines: string[] = [];

  // Opening line
  let opener = `Act as a ${fields.role || 'Copywriter'}`;
  if (fields.experience) opener += ` (${fields.experience} level)`;
  if (fields.brandVoice && fields.brandVoice !== 'None') opener += ` applying the ${fields.brandVoice} brand voice`;
  opener += '.';
  lines.push(opener);

  // CONTEXT
  if (fields.topic || fields.audience || fields.goal) {
    lines.push('');
    lines.push('CONTEXT');
    if (fields.topic) lines.push(`- Topic: ${fields.topic}`);
    if (fields.audience) lines.push(`- Audience: ${fields.audience}`);
    if (fields.goal) lines.push(`- Goal: ${fields.goal}`);
    if (fields.keyMessage) lines.push(`- Key message: ${fields.keyMessage}`);
    if (fields.background) lines.push(`- Background: ${fields.background}`);
  }

  // BRAND VOICE block (injected when preset is provided and brandVoice is not 'None')
  if (preset && fields.brandVoice && fields.brandVoice !== 'None') {
    lines.push('');
    lines.push('BRAND VOICE');
    if (preset.tone_guidance) lines.push(`- Tone: ${preset.tone_guidance}`);
    if (preset.role_guidance) lines.push(`- Voice persona: ${preset.role_guidance}`);
    if (preset.example_phrases && preset.example_phrases.length > 0) {
      lines.push(`- Example phrases: ${preset.example_phrases.map(p => `"${p}"`).join(', ')}`);
    }
    if (preset.things_to_avoid) lines.push(`- Avoid: ${preset.things_to_avoid}`);
  }

  // CONSTRAINTS
  const hasConstraints = fields.avoid || fields.toneRestrictions.length > 0 || fields.complianceFlags.length > 0;
  if (hasConstraints) {
    lines.push('');
    lines.push('CONSTRAINTS');
    if (fields.avoid) lines.push(`- Avoid: ${fields.avoid}`);
    if (fields.toneRestrictions.length > 0) lines.push(`- Tone restrictions: ${fields.toneRestrictions.join(', ')}`);
    if (fields.complianceFlags.length > 0) lines.push(`- Compliance: ${fields.complianceFlags.join('; ')}`);
  }

  // DELIVERABLE
  if (fields.format || fields.length || fields.tone.length > 0 || fields.language) {
    lines.push('');
    lines.push('DELIVERABLE');
    if (fields.format) lines.push(`- Format: ${fields.format}`);
    if (fields.length) lines.push(`- Length: ${fields.length}`);
    if (fields.tone.length > 0) lines.push(`- Tone: ${fields.tone.join(', ')}`);
    if (fields.language) lines.push(`- Language: ${fields.language}`);
    if (fields.cta) lines.push(`- Call to action: ${fields.cta}`);
    const v = fields.variations || 1;
    lines.push(`- Provide ${v} variation${v > 1 ? 's' : ''}, numbered.`);
  }

  lines.push('');
  lines.push('Output the deliverable now. Do not include preamble or explanation.');

  return lines.join('\n');
}
