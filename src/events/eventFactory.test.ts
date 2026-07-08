import { describe, expect, it } from 'vitest';
import { createCompanyEvent } from './eventFactory';

describe('Company Event Factory', () => {
  it('creates deterministic ids and classification metadata', () => {
    const event = createCompanyEvent({
      companyKey: 'DIXON',
      companyName: 'Dixon Technologies (India) Ltd',
      source: 'bse',
      date: '2024-03-18T10:00:00.000Z',
      title: 'Company receives letter of intent for large order',
    });

    expect(event.id).toBe('dixon:bse:order_win:2024-03-18:company-receives-letter-of-intent-for-large-order');
    expect(event.type).toBe('order_win');
    expect(event.importance).toBe('high');
    expect(event.tags).toContain('order-win');
  });

  it('respects explicit event types', () => {
    const event = createCompanyEvent({
      companyKey: 'HAVELLS',
      companyName: 'Havells India Ltd',
      source: 'manual',
      type: 'pledge',
      date: '2024-06-30',
      title: 'Promoter pledge increased',
      importance: 'high',
    });

    expect(event.type).toBe('pledge');
    expect(event.importance).toBe('high');
    expect(event.tags).toContain('pledge');
  });
});
