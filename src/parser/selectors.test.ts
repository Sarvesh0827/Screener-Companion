import { describe, it, expect } from 'vitest';
import { SELECTORS, METRIC_KEY_MAP } from './selectors';

describe('Selectors and Mapping Tests', () => {
  it('should have required selectors defined', () => {
    expect(SELECTORS.companyName).toBeDefined();
    expect(SELECTORS.quartersTable).toBeDefined();
    expect(SELECTORS.pnlTable).toBeDefined();
  });

  it('should map keys to correct types and units', () => {
    expect(METRIC_KEY_MAP['Sales']).toEqual({ key: 'sales', unit: 'crores' });
    expect(METRIC_KEY_MAP['OPM %']).toEqual({ key: 'opm_percent', unit: 'percent' });
  });
});
