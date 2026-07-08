import { describe, expect, it } from 'vitest';
import { classifyAnnouncement } from './classify';

describe('Event Classification', () => {
  it('classifies dividend announcements', () => {
    const result = classifyAnnouncement('Board approves interim dividend and record date');

    expect(result.type).toBe('dividend');
    expect(result.importance).toBe('medium');
    expect(result.tags).toContain('dividend');
  });

  it('classifies credit rating announcements', () => {
    const result = classifyAnnouncement('CRISIL upgrades long term bank facilities rating');

    expect(result.type).toBe('credit_rating');
    expect(result.tags).toContain('credit-rating');
  });

  it('falls back to a generic announcement', () => {
    const result = classifyAnnouncement('General update for shareholders');

    expect(result.type).toBe('announcement');
    expect(result.importance).toBe('low');
  });
});
