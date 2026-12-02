import { describe, expect, it } from 'vitest';
import { initialForm } from './propertyForm.js';

describe('initialForm', () => {
  it('does not prefill a new listing with fabricated map coordinates', () => {
    expect(initialForm.latitude).toBe('');
    expect(initialForm.longitude).toBe('');
  });
});
