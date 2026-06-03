import { describe, expect, it } from 'vitest';
import { buildSecretRestorePlan, validateSecretRestorePayload } from '@/lib/secret-restore';

describe('secret restore validation', () => {
  it('accepts valid encrypted export format', () => {
    const result = validateSecretRestorePayload({
      format: 'petlacalli-secret-export.v1',
      secrets: [
        {
          id: 'a',
          title: 'API Key',
          url: 'secret://api-key',
          notes: 'petlacalli-secret-v1:abc',
          tags: ['prod', 'api'],
        },
      ],
    });

    expect(result.valid).toBe(true);
    expect(result.entries).toHaveLength(1);
    expect(result.entries[0].url).toBe('secret://api-key');
    expect(result.issues).toHaveLength(0);
  });

  it('rejects unencrypted notes', () => {
    const result = validateSecretRestorePayload({
      format: 'petlacalli-secret-export.v1',
      secrets: [
        {
          url: 'secret://plain',
          notes: 'this-is-plain-text',
        },
      ],
    });

    expect(result.valid).toBe(false);
    expect(result.entries).toHaveLength(0);
    expect(result.issues.some((issue) => issue.code === 'unencrypted-notes')).toBe(true);
  });

  it('deduplicates duplicate URLs using last occurrence', () => {
    const result = validateSecretRestorePayload({
      format: 'petlacalli-secret-export.v1',
      secrets: [
        {
          url: 'secret://dup',
          title: 'First',
          notes: 'petlacalli-secret-v1:first',
        },
        {
          url: 'secret://dup',
          title: 'Second',
          notes: 'petlacalli-secret-v1:second',
        },
      ],
    });

    expect(result.valid).toBe(true);
    expect(result.entries).toHaveLength(1);
    expect(result.entries[0].title).toBe('Second');
    expect(result.issues.some((issue) => issue.code === 'duplicate-url')).toBe(true);
  });
});

describe('secret restore plan', () => {
  it('splits creates, updates and unchanged entries', () => {
    const plan = buildSecretRestorePlan(
      [
        {
          sourceIndex: 0,
          importId: null,
          title: 'New Secret',
          url: 'secret://new',
          notes: 'petlacalli-secret-v1:new',
          tags: ['new'],
        },
        {
          sourceIndex: 1,
          importId: null,
          title: 'Rotate',
          url: 'secret://existing',
          notes: 'petlacalli-secret-v1:rotated',
          tags: ['ops'],
        },
        {
          sourceIndex: 2,
          importId: null,
          title: 'No Change',
          url: 'secret://same',
          notes: 'petlacalli-secret-v1:same',
          tags: ['stable'],
        },
      ],
      [
        {
          id: 'existing-id',
          title: 'Old',
          url: 'secret://existing',
          notes: 'petlacalli-secret-v1:old',
          tags: [{ name: 'ops' }],
        },
        {
          id: 'same-id',
          title: 'No Change',
          url: 'secret://same',
          notes: 'petlacalli-secret-v1:same',
          tags: [{ name: 'stable' }],
        },
      ]
    );

    expect(plan.creates).toHaveLength(1);
    expect(plan.updates).toHaveLength(1);
    expect(plan.unchanged).toHaveLength(1);
    expect(plan.updates[0].id).toBe('existing-id');
  });
});
