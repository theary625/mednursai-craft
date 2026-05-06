import { describe, it, expect } from 'vitest';
import {
  assembleLongFormWritingPrompt,
  defaultLongFormWritingFields,
  type LongFormWritingFields,
} from '../longFormWriting';
import type { BrandPreset } from '../marketing';

const testPreset: BrandPreset = {
  name: 'Professional',
  tone_guidance: 'Authoritative yet empathetic',
  example_phrases: ['evidence-based practice'],
  things_to_avoid: 'Slang',
  role_guidance: 'Senior clinical educator',
};

describe('assembleLongFormWritingPrompt', () => {
  it('produces a sane prompt from default fields with no broken lines', () => {
    const result = assembleLongFormWritingPrompt(defaultLongFormWritingFields);
    expect(result).toContain('Act as a Clinical Educator');
    // No broken conditional lines like "- :" or empty bullets
    expect(result).not.toMatch(/^- :\s*$/m);
    expect(result).not.toMatch(/^  •\s*$/m);
    // Should not have CONTEXT/CONSTRAINTS/DELIVERABLE since defaults have no topic
    expect(result).not.toContain('CONTEXT');
  });

  it('includes all section headers with full fields', () => {
    const full: LongFormWritingFields = {
      role: 'Medical Journalist',
      experience: 'Expert',
      clinicalAuthority: 'Clinical specialist',
      brandVoice: 'Mednurse Professional',
      topic: 'IV Cannulation safety',
      audience: 'Cambodian nurses',
      readerGoal: 'Improve patient outcomes',
      keyQuestions: 'What is IV cannulation?\nWhy is sterile technique important?',
      sourcesContext: 'WHO guidelines 2024',
      avoid: 'Jargon, slang',
      toneRestrictions: ['No slang', 'No emojis'],
      complianceFlags: ['Add medical disclaimer footer'],
      readingLevel: 'College',
      format: 'Blog post',
      wordCount: 'Long (1000–2000)',
      structure: ['With H2/H3 headings', 'Summary at start'],
      tone: ['Professional', 'Authoritative'],
      language: 'English',
      cta: 'Visit mednurse.com',
      seoKeywords: 'IV cannulation, nurse training',
    };
    const result = assembleLongFormWritingPrompt(full);
    expect(result).toContain('CONTEXT');
    expect(result).toContain('CONSTRAINTS');
    expect(result).toContain('DELIVERABLE');
    expect(result).toContain('Medical Journalist');
    expect(result).toContain('Expert level');
    expect(result).toContain('Mednurse Professional');
    expect(result).toContain('Clinical specialist');
    expect(result).toContain('IV Cannulation safety');
    expect(result).toContain('Cambodian nurses');
    expect(result).toContain('Improve patient outcomes');
    expect(result).toContain('WHO guidelines 2024');
    expect(result).toContain('Jargon, slang');
    expect(result).toContain('No slang, No emojis');
    expect(result).toContain('Add medical disclaimer footer');
    expect(result).toContain('College');
    expect(result).toContain('Blog post');
    expect(result).toContain('Long (1000–2000)');
    expect(result).toContain('With H2/H3 headings, Summary at start');
    expect(result).toContain('Professional, Authoritative');
    expect(result).toContain('Visit mednurse.com');
    expect(result).toContain('IV cannulation, nurse training');
  });

  it('skips lines for empty optional fields (cta, sourcesContext, seoKeywords)', () => {
    const fields: LongFormWritingFields = {
      ...defaultLongFormWritingFields,
      topic: 'Test topic',
      audience: 'Nurses',
      format: 'Article',
      language: 'English',
      cta: '',
      sourcesContext: '',
      seoKeywords: '',
    };
    const result = assembleLongFormWritingPrompt(fields);
    expect(result).not.toContain('Call to action');
    expect(result).not.toContain('Sources & references');
    expect(result).not.toContain('SEO keywords');
    // No empty bullet lines
    expect(result).not.toMatch(/^- :\s*$/m);
  });

  it('skips reading level line when set to "No constraint"', () => {
    const fields: LongFormWritingFields = {
      ...defaultLongFormWritingFields,
      topic: 'Test',
      avoid: 'something',
      readingLevel: 'No constraint',
    };
    const result = assembleLongFormWritingPrompt(fields);
    expect(result).not.toContain('Reading level');
  });

  it('renders keyQuestions as bulleted list', () => {
    const fields: LongFormWritingFields = {
      ...defaultLongFormWritingFields,
      topic: 'Test',
      keyQuestions: 'What is X?\nWhy does Y matter?\nHow to do Z?',
    };
    const result = assembleLongFormWritingPrompt(fields);
    expect(result).toContain('Key questions to answer:');
    expect(result).toContain('• What is X?');
    expect(result).toContain('• Why does Y matter?');
    expect(result).toContain('• How to do Z?');
  });

  it('injects BRAND VOICE block with preset', () => {
    const fields: LongFormWritingFields = {
      ...defaultLongFormWritingFields,
      brandVoice: 'Professional',
      topic: 'Test',
    };
    const result = assembleLongFormWritingPrompt(fields, testPreset);
    expect(result).toContain('BRAND VOICE');
    expect(result).toContain('Authoritative yet empathetic');
  });

  it('omits BRAND VOICE when brandVoice is empty', () => {
    const fields: LongFormWritingFields = {
      ...defaultLongFormWritingFields,
      brandVoice: '',
      topic: 'Test',
    };
    const result = assembleLongFormWritingPrompt(fields, testPreset);
    expect(result).not.toContain('BRAND VOICE');
  });
});
