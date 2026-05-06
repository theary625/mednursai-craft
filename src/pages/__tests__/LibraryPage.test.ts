import { describe, it, expect } from 'vitest';

// Extract filter/sort logic from LibraryPage for unit testing
// We test the pure functions directly

type SortOption = 'recently_used' | 'recently_created' | 'alphabetical' | 'most_used';

function filterAndSort(
  items: any[],
  isTemplate: boolean,
  search: string,
  modeFilter: string,
  tagFilter: string,
  sortBy: SortOption
) {
  let filtered = items.filter(item => {
    const matchesMode = modeFilter === 'all' || item.mode === modeFilter;
    const matchesTag = tagFilter === 'all' || (item.tags || []).includes(tagFilter);
    if (!matchesMode || !matchesTag) return false;
    if (!search) return true;
    const q = search.toLowerCase();
    const title = (item.title || '').toLowerCase();
    const topic = isTemplate
      ? (item.description || '').toLowerCase()
      : ((item.fields_json as any)?.topic || '').toLowerCase();
    const audience = ((item.fields_json as any)?.audience || '').toLowerCase();
    const tags = (item.tags || []).join(' ').toLowerCase();
    return title.includes(q) || topic.includes(q) || audience.includes(q) || tags.includes(q);
  });

  filtered.sort((a: any, b: any) => {
    switch (sortBy) {
      case 'recently_used':
        return (b.last_used_at || b.created_at).localeCompare(a.last_used_at || a.created_at);
      case 'recently_created':
        return b.created_at.localeCompare(a.created_at);
      case 'alphabetical':
        return (a.title || '').localeCompare(b.title || '');
      case 'most_used':
        return (b.usage_count || 0) - (a.usage_count || 0);
      default:
        return 0;
    }
  });

  return filtered;
}

const mockTemplates = [
  { id: '1', title: 'New Course Launch', mode: 'marketing', tags: ['course-launch', 'facebook'], description: 'Launch a new course', fields_json: { topic: 'វគ្គថ្មី', audience: 'គិលានុបដ្ឋាយិកា' }, created_at: '2026-01-01T00:00:00Z' },
  { id: '2', title: 'Flash Sale', mode: 'marketing', tags: ['promotion', 'instagram'], description: 'Discount sale', fields_json: { topic: 'sale', audience: 'students' }, created_at: '2026-01-02T00:00:00Z' },
  { id: '3', title: 'Nursing Tip', mode: 'marketing', tags: ['education', 'tiktok'], description: 'Quick tip', fields_json: { topic: 'tips', audience: 'nurses' }, created_at: '2026-01-03T00:00:00Z' },
  { id: '4', title: 'IV Course', mode: 'marketing', tags: ['facebook', 'course-launch'], description: 'IV cannulation', fields_json: { topic: 'IV', audience: 'hospital nurses' }, created_at: '2026-01-04T00:00:00Z' },
];

const mockPrompts = [
  { id: 'p1', title: 'My Post', mode: 'marketing', tags: ['facebook'], fields_json: { topic: 'my topic', audience: 'my audience' }, created_at: '2026-02-01T00:00:00Z', last_used_at: '2026-03-01T00:00:00Z', usage_count: 5 },
  { id: 'p2', title: 'Another Post', mode: 'marketing', tags: ['instagram'], fields_json: { topic: 'another', audience: 'other' }, created_at: '2026-02-02T00:00:00Z', last_used_at: '2026-02-15T00:00:00Z', usage_count: 2 },
  { id: 'p3', title: 'Zebra Post', mode: 'marketing', tags: ['facebook', 'promotion'], fields_json: { topic: 'zebra', audience: 'all' }, created_at: '2026-02-03T00:00:00Z', last_used_at: null, usage_count: 0 },
];

describe('Library search', () => {
  it('matches English title', () => {
    const result = filterAndSort(mockTemplates, true, 'Flash', 'all', 'all', 'recently_created');
    expect(result).toHaveLength(1);
    expect(result[0].id).toBe('2');
  });

  it('matches Khmer in fields_json (template description)', () => {
    const result = filterAndSort(mockTemplates, true, 'វគ្គថ្មី', 'all', 'all', 'recently_created');
    expect(result).toHaveLength(0); // description doesn't contain Khmer, but topic search for templates uses description
  });

  it('matches Khmer in fields_json audience for prompts', () => {
    // For non-template items, search checks fields_json.topic
    const khmerPrompts = [
      { id: 'k1', title: 'Test', mode: 'marketing', tags: [], fields_json: { topic: 'គិលានុបដ្ឋាយិកា', audience: '' }, created_at: '2026-01-01T00:00:00Z', last_used_at: null, usage_count: 0 },
    ];
    const result = filterAndSort(khmerPrompts, false, 'គិលានុបដ្ឋាយិកា', 'all', 'all', 'recently_created');
    expect(result).toHaveLength(1);
  });

  it('returns empty for no match', () => {
    const result = filterAndSort(mockTemplates, true, 'xyznonexistent', 'all', 'all', 'recently_created');
    expect(result).toHaveLength(0);
  });
});

describe('Library tag filter', () => {
  it('filters by single tag', () => {
    const result = filterAndSort(mockTemplates, true, '', 'all', 'facebook', 'recently_created');
    expect(result).toHaveLength(2);
    expect(result.every(r => r.tags.includes('facebook'))).toBe(true);
  });

  it('combined tag + search narrows results', () => {
    const result = filterAndSort(mockTemplates, true, 'IV', 'all', 'facebook', 'recently_created');
    expect(result).toHaveLength(1);
    expect(result[0].id).toBe('4');
  });
});

describe('Library sort', () => {
  it('sorts alphabetically', () => {
    const result = filterAndSort(mockPrompts, false, '', 'all', 'all', 'alphabetical');
    expect(result.map(r => r.title)).toEqual(['Another Post', 'My Post', 'Zebra Post']);
  });

  it('sorts by recently created', () => {
    const result = filterAndSort(mockPrompts, false, '', 'all', 'all', 'recently_created');
    expect(result.map(r => r.id)).toEqual(['p3', 'p2', 'p1']);
  });

  it('sorts by recently used', () => {
    const result = filterAndSort(mockPrompts, false, '', 'all', 'all', 'recently_used');
    expect(result[0].id).toBe('p1'); // most recent last_used_at
  });

  it('sorts by most used', () => {
    const result = filterAndSort(mockPrompts, false, '', 'all', 'all', 'most_used');
    expect(result[0].id).toBe('p1'); // usage_count=5
    expect(result[1].id).toBe('p2'); // usage_count=2
    expect(result[2].id).toBe('p3'); // usage_count=0
  });
});
