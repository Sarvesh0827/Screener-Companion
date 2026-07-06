import { describe, it, expect } from 'vitest';
import { computeCAGR, computeYoYGrowth, computeQoQGrowth, computeMarginStability } from './metrics';

describe('Derived Metrics Math Tests', () => {
  it('should compute CAGR correctly', () => {
    // 100 growing to 121 in 2 years is exactly 10% CAGR
    const values = [100, 110, 121];
    const cagr = computeCAGR(values, 1, 2);
    expect(cagr).toBeCloseTo(10, 5);

    // Negative case: start value is 0
    expect(computeCAGR([0, 110, 121], 1, 2)).toBeNull();
    // Negative case: start value is negative
    expect(computeCAGR([-100, 110, 121], 1, 2)).toBeNull();
  });

  it('should compute YoY Growth correctly', () => {
    const values = [100, 110, 121, 150];
    const growth = computeYoYGrowth(values, 1);
    expect(growth[0]).toBeNull();
    expect(growth[1]).toBeCloseTo(10, 5); // (110-100)/100 = 10%
    expect(growth[2]).toBeCloseTo(10, 5); // (121-110)/110 = 10%
  });

  it('should compute QoQ Growth correctly', () => {
    const values = [100, 120, 150];
    const qoq = computeQoQGrowth(values);
    expect(qoq[0]).toBeNull();
    expect(qoq[1]).toBeCloseTo(20, 5);
  });

  it('should compute Margin Stability correctly', () => {
    const values = [10, 10, 10, 10];
    // stddev of a constant list should be 0
    expect(computeMarginStability(values, 4)).toBe(0);

    const values2 = [10, 12, 14, 16]; // mean 13, variance (9+1+1+9)/3 = 6.666
    const stability = computeMarginStability(values2, 4);
    expect(stability).toBeCloseTo(2.58198889747, 5);
  });
});
