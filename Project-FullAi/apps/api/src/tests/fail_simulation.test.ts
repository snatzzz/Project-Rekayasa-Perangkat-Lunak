import { describe, it, expect } from 'node:test';

describe('Fail simulation', () => {
  it('should deliberately fail', () => {
    expect(1).toBe(2);
  });
});

