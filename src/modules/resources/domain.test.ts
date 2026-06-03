import { describe, expect, test } from 'vitest';
import { getResourceDisplayKind, resourceKindLabel } from '@/modules/resources/domain';

describe('resource domain helpers', () => {
  test('normalizes unknown kind to link', () => {
    expect(getResourceDisplayKind('unknown-kind')).toBe('link');
    expect(getResourceDisplayKind(null)).toBe('link');
  });

  test('returns localized labels for key kinds', () => {
    expect(resourceKindLabel('repo')).toBe('Repo');
    expect(resourceKindLabel('video')).toBe('Video');
    expect(resourceKindLabel('document')).toBe('Documento');
    expect(resourceKindLabel('secret')).toBe('Secreto');
  });
});
