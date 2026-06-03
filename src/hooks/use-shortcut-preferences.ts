'use client';

import * as React from 'react';
import {
  SHORTCUT_STORAGE_KEY,
  defaultShortcutMap,
  sanitizeShortcutMap,
  type ShortcutActionId,
  type ShortcutMap,
} from '@/lib/shortcuts';

export function useShortcutPreferences() {
  const [shortcuts, setShortcuts] = React.useState<ShortcutMap>(defaultShortcutMap);
  const [loaded, setLoaded] = React.useState(false);

  React.useEffect(() => {
    try {
      const storedValue = window.localStorage.getItem(SHORTCUT_STORAGE_KEY);
      if (storedValue) {
        const parsedValue = JSON.parse(storedValue) as Partial<Record<ShortcutActionId, string>>;
        setShortcuts(sanitizeShortcutMap(parsedValue));
      }
    } catch {
      setShortcuts(defaultShortcutMap);
    } finally {
      setLoaded(true);
    }
  }, []);

  const persist = React.useCallback((nextShortcuts: ShortcutMap) => {
    setShortcuts(nextShortcuts);
    window.localStorage.setItem(SHORTCUT_STORAGE_KEY, JSON.stringify(nextShortcuts));
  }, []);

  const setAllShortcuts = React.useCallback(
    (nextShortcuts: ShortcutMap) => {
      persist(sanitizeShortcutMap(nextShortcuts));
    },
    [persist]
  );

  const updateShortcut = React.useCallback(
    (actionId: ShortcutActionId, value: string) => {
      const nextShortcuts = sanitizeShortcutMap({
        ...shortcuts,
        [actionId]: value,
      });
      persist(nextShortcuts);
    },
    [persist, shortcuts]
  );

  const resetShortcuts = React.useCallback(() => {
    persist(defaultShortcutMap);
  }, [persist]);

  return {
    shortcuts,
    loaded,
    setAllShortcuts,
    updateShortcut,
    resetShortcuts,
  };
}
