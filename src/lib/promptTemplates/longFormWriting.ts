export interface LongFormWritingFields {
  role: string;
  experience: string;
  clinicalAuthority: string;
  brandVoice: string;
  topic: string;
  audience: string;
  readerGoal: string;
  keyQuestions: string;
  sourcesContext: string;
  avoid: string;
  toneRestrictions: string[];
  complianceFlags: string[];
  readingLevel: string;
  format: string;
  wordCount: string;
  structure: string[];
  tone: string[];
  language: string;
  cta: string;
  seoKeywords: string;
}

export const defaultLongFormWritingFields: LongFormWritingFields = {
  role: 'Clinical Educator',
  experience: 'Senior',
  clinicalAuthority: 'Practicing nurse',
  brandVoice: '',
  topic: '',
  audience: '',
  readerGoal: '',
  keyQuestions: '',
  sourcesContext: '',
  avoid: '',
  toneRestrictions: [],
  complianceFlags: [],
  readingLevel: 'No constraint',
  format: '',
  wordCount: 'Medium (500–1000)',
  structure: [],
  tone: [],
  language: '',
  cta: '',
  seoKeywords: '',
};

export const LONG_FORM_ROLES = [
  'Healthcare Writer',
  'Clinical Educator',
  'Medical Journalist',
  'Course Curriculum Writer',
  'Patient Educator',
  'Subject Matter Expert',
];

export const CLINICAL_AUTHORITIES = [
  'General audience',
  'Nursing student',
  'Practicing nurse',
  'Clinical specialist',
];

export const LONG_FORM_FORMATS = [
  'Blog post',
  'Article',
  'Course introduction',
  'Lesson explainer',
  'Newsletter feature',
  'White paper section',
  'Educational video script',
  'Patient handout',
  'FAQ document',
];

export const LONG_FORM_WORD_COUNTS = [
  { value: 'Short (300–500)', label: 'Short' },
  { value: 'Medium (500–1000)', label: 'Medium' },
  { value: 'Long (1000–2000)', label: 'Long' },
  { value: 'Very long (2000+)', label: 'Very long' },
];

export const LONG_FORM_STRUCTURES = [
  'With H2/H3 headings',
  'Intro + body + conclusion',
  'Bullet points where useful',
  'Key takeaways box at end',
  'FAQ section',
  'Summary at start',
];

export const LONG_FORM_TONES = [
  'Professional',
  'Educational',
  'Empathetic',
  'Authoritative',
  'Conversational',
  'Inspiring',
  'Reassuring',
];

export const LONG_FORM_LANGUAGES = [
  'Khmer',
  'English',
  'Bilingual side-by-side',
  'Khmer with English medical terms in parentheses',
];

export const LONG_FORM_TONE_RESTRICTIONS = [
  'No slang',
  'No emojis',
  'No hype/exaggeration',
  'No medical jargon',
  'No English-only words',
  'No first-person voice',
];

export const LONG_FORM_COMPLIANCE_FLAGS = [
  'Add medical disclaimer footer',
  'No diagnostic claims',
  'No specific drug names or doses',
  'Cite sources for clinical claims',
];

export const LONG_FORM_READING_LEVELS = [
  'No constraint',
  'Grade 8 (general public)',
  'Grade 10 (high school)',
  'Grade 12 (college-bound)',
  'College',
  'Professional/clinical',
];

import type { BrandPreset } from './marketing';
export type { BrandPreset };

export function assembleLongFormWritingPrompt(fields: LongFormWritingFields, preset?: BrandPreset): string {
  const lines: string[] = [];

  // Opening line
  let opener = `Act as a ${fields.role || 'Clinical Educator'}`;
  if (fields.experience) opener += ` (${fields.experience} level)`;
  if (fields.brandVoice && fields.brandVoice !== 'None') opener += ` applying the ${fields.brandVoice} brand voice`;
  opener += `, writing for a ${fields.clinicalAuthority || 'Practicing nurse'} reader.`;
  lines.push(opener);

  // CONTEXT
  if (fields.topic || fields.audience || fields.readerGoal || fields.keyQuestions || fields.sourcesContext) {
    lines.push('');
    lines.push('CONTEXT');
    if (fields.topic) lines.push(`- Topic: ${fields.topic}`);
    if (fields.audience) lines.push(`- Audience: ${fields.audience}`);
    if (fields.readerGoal) lines.push(`- Reader goal: ${fields.readerGoal}`);
    if (fields.keyQuestions) {
      const questions = fields.keyQuestions
        .split('\n')
        .map(q => q.trim())
        .filter(q => q)
        .map(q => `  • ${q}`)
        .join('\n');
      if (questions) lines.push(`- Key questions to answer:\n${questions}`);
    }
    if (fields.sourcesContext) lines.push(`- Sources & references: ${fields.sourcesContext}`);
  }

  // BRAND VOICE block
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
  const hasConstraints =
    fields.avoid ||
    fields.toneRestrictions.length > 0 ||
    fields.complianceFlags.length > 0 ||
    (fields.readingLevel && fields.readingLevel !== 'No constraint');
  if (hasConstraints) {
    lines.push('');
    lines.push('CONSTRAINTS');
    if (fields.avoid) lines.push(`- Avoid: ${fields.avoid}`);
    if (fields.toneRestrictions.length > 0) lines.push(`- Tone restrictions: ${fields.toneRestrictions.join(', ')}`);
    if (fields.complianceFlags.length > 0) lines.push(`- Compliance: ${fields.complianceFlags.join('; ')}`);
    if (fields.readingLevel && fields.readingLevel !== 'No constraint') {
      lines.push(`- Reading level: ${fields.readingLevel}`);
    }
  }

  // DELIVERABLE
  if (fields.format || fields.wordCount || fields.tone.length > 0 || fields.language) {
    lines.push('');
    lines.push('DELIVERABLE');
    if (fields.format) lines.push(`- Format: ${fields.format}`);
    if (fields.wordCount) lines.push(`- Length: ${fields.wordCount}`);
    if (fields.structure.length > 0) lines.push(`- Structure: ${fields.structure.join(', ')}`);
    if (fields.tone.length > 0) lines.push(`- Tone: ${fields.tone.join(', ')}`);
    if (fields.language) lines.push(`- Language: ${fields.language}`);
    if (fields.cta) lines.push(`- Call to action: ${fields.cta}`);
    if (fields.seoKeywords) lines.push(`- SEO keywords to include naturally: ${fields.seoKeywords}`);
  }

  lines.push('');
  lines.push('Write the deliverable now. Do not include preamble, meta-commentary, or explanation of your approach. If sources are referenced, cite them inline.');

  return lines.join('\n');
}
