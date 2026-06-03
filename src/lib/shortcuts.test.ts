import { describe, expect, test } from 'vitest';
import { normalizeShortcut, matchesShortcut } from '@/lib/shortcuts';

describe('shortcut utilities', () => {
  test('normalizes aliases to Mod token', () => {
    expect(normalizeShortcut('cmd+k')).toBe('Mod+K');
    expect(normalizeShortcut('ctrl+shift+p')).toBe('Mod+Shift+P');
  });

  test('matches keyboard event with shortcut', () => {
    const event = new KeyboardEvent('keydown', {
      key: 'k',
      ctrlKey: true,
    });

    expect(matchesShortcut(event, 'Mod+K')).toBe(true);
    expect(matchesShortcut(event, 'Mod+Shift+K')).toBe(false);
  });
});
