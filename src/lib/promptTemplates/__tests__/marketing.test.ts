import { describe, it, expect } from 'vitest';
import {
  assembleMarketingPrompt,
  defaultMarketingFields,
  type MarketingFields,
} from '../marketing';

describe('assembleMarketingPrompt', () => {
  it('returns minimal prompt for default fields', () => {
    const result = assembleMarketingPrompt(defaultMarketingFields);
    expect(result).toContain('Act as a Copywriter');
    expect(result).toContain('Output the deliverable now');
  });

  it('includes all filled fields in output', () => {
    const fields: MarketingFields = {
      role: 'Brand Strategist',
      experience: 'Senior',
      brandVoice: 'Mednurse Professional',
      topic: 'IV cannulation course',
      audience: 'Cambodian nurses',
      goal: 'Course enrollment',
      keyMessage: 'Learn IV skills',
      background: 'New course launching',
      avoid: 'medical jargon',
      toneRestrictions: ['No slang'],
      complianceFlags: ['No diagnostic claims'],
      format: 'Facebook post',
      length: 'Medium (100–200 words)',
      tone: ['Friendly', 'Educational'],
      language: 'Khmer',
      cta: 'Register at mednurse.com',
      variations: 2,
    };
    const result = assembleMarketingPrompt(fields);
    expect(result).toContain('Brand Strategist');
    expect(result).toContain('Senior level');
    expect(result).toContain('Mednurse Professional');
    expect(result).toContain('IV cannulation course');
    expect(result).toContain('Cambodian nurses');
    expect(result).toContain('Course enrollment');
    expect(result).toContain('Learn IV skills');
    expect(result).toContain('medical jargon');
    expect(result).toContain('No slang');
    expect(result).toContain('No diagnostic claims');
    expect(result).toContain('Facebook post');
    expect(result).toContain('Medium (100–200 words)');
    expect(result).toContain('Friendly, Educational');
    expect(result).toContain('Khmer');
    expect(result).toContain('Register at mednurse.com');
    expect(result).toContain('2 variations');
  });

  it('skips empty optional fields', () => {
    const fields: MarketingFields = {
      ...defaultMarketingFields,
      topic: 'Test',
      audience: 'Nurses',
    };
    const result = assembleMarketingPrompt(fields);
    expect(result).not.toContain('Key message');
    expect(result).not.toContain('Background');
    expect(result).not.toContain('Avoid');
    expect(result).not.toContain('CONSTRAINTS');
  });
});
