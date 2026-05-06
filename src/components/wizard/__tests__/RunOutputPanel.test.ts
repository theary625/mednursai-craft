import { describe, it, expect } from 'vitest';

// Inline the parser since it's not exported
function splitVariations(text: string): string[] {
  const parts = text.split(/(?=^(?:\*\*)?[0-9]+[\.\)]\s)/m).filter(p => p.trim());
  return parts.length > 1 ? parts : [text];
}

describe('splitVariations', () => {
  it('splits numbered variations with "1. " format', () => {
    const text = '1. First variation\nSome details\n2. Second variation\nMore details\n3. Third variation';
    const result = splitVariations(text);
    expect(result).toHaveLength(3);
    expect(result[0]).toContain('First variation');
    expect(result[1]).toContain('Second variation');
    expect(result[2]).toContain('Third variation');
  });

  it('splits bold numbered variations like "**1. "', () => {
    const text = '**1. Bold first**\nContent\n**2. Bold second**\nContent';
    const result = splitVariations(text);
    expect(result).toHaveLength(2);
  });

  it('splits variations with "1) " format', () => {
    const text = '1) First\n2) Second\n3) Third';
    const result = splitVariations(text);
    expect(result).toHaveLength(3);
  });

  it('returns single block when no numbered headings found', () => {
    const text = 'Just a single block of text without any numbered headings.';
    const result = splitVariations(text);
    expect(result).toHaveLength(1);
    expect(result[0]).toBe(text);
  });

  it('returns single block when only one numbered item', () => {
    const text = '1. Only one variation here with lots of content.';
    const result = splitVariations(text);
    expect(result).toHaveLength(1);
  });

  it('handles multiline content within variations', () => {
    const text = '1. First variation\nLine 2 of first\nLine 3 of first\n2. Second variation\nLine 2 of second';
    const result = splitVariations(text);
    expect(result).toHaveLength(2);
    expect(result[0]).toContain('Line 3 of first');
    expect(result[1]).toContain('Line 2 of second');
  });

  it('handles empty input', () => {
    const result = splitVariations('');
    expect(result).toHaveLength(1);
  });

  it('preserves markdown within variations', () => {
    const text = '1. **Bold title**\n- bullet point\n- another bullet\n2. *Italic title*\n> quote';
    const result = splitVariations(text);
    expect(result).toHaveLength(2);
    expect(result[0]).toContain('**Bold title**');
    expect(result[1]).toContain('*Italic title*');
  });
});
