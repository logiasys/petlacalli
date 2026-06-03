export type ShortcutActionId =
  | 'openCommandPalette'
  | 'focusSearch'
  | 'newBookmark'
  | 'openImportExport'
  | 'toggleSidebar'
  | 'toggleTheme'
  | 'refreshData'
  | 'switchToBoard';

export type ShortcutMap = Record<ShortcutActionId, string>;

export type ShortcutDefinition = {
  id: ShortcutActionId;
  label: string;
  description: string;
  defaultShortcut: string;
};

const shortcutDefinitions: ShortcutDefinition[] = [
  {
    id: 'openCommandPalette',
    label: 'Abrir paleta de comandos',
    description: 'Abre el lanzador global de acciones.',
    defaultShortcut: 'Mod+K',
  },
  {
    id: 'focusSearch',
    label: 'Buscar recursos',
    description: 'Enfoca el buscador principal.',
    defaultShortcut: 'Mod+/',
  },
  {
    id: 'newBookmark',
    label: 'Nuevo recurso',
    description: 'Abre el modal para añadir un bookmark o recurso.',
    defaultShortcut: 'N',
  },
  {
    id: 'openImportExport',
    label: 'Importar / Exportar',
    description: 'Abre el panel de importacion y exportacion.',
    defaultShortcut: 'I',
  },
  {
    id: 'toggleSidebar',
    label: 'Mostrar sidebar',
    description: 'Abre o cierra la barra lateral.',
    defaultShortcut: 'S',
  },
  {
    id: 'toggleTheme',
    label: 'Cambiar tema',
    description: 'Alterna entre tema claro y oscuro.',
    defaultShortcut: 'D',
  },
  {
    id: 'refreshData',
    label: 'Recargar datos',
    description: 'Vuelve a cargar datos desde la app.',
    defaultShortcut: 'R',
  },
  {
    id: 'switchToBoard',
    label: 'Cambiar a vista board',
    description: 'Abre la vista board/canvas actual.',
    defaultShortcut: 'B',
  },
];

export const SHORTCUT_STORAGE_KEY = 'petlacalli.shortcuts.v1';
export const shortcutRegistry = shortcutDefinitions;

export const defaultShortcutMap: ShortcutMap = shortcutDefinitions.reduce(
  (accumulator, shortcut) => {
    accumulator[shortcut.id] = shortcut.defaultShortcut;
    return accumulator;
  },
  {} as ShortcutMap
);

function normalizeKeyToken(token: string) {
  const lowerToken = token.trim().toLowerCase();

  if (!lowerToken) {
    return '';
  }

  if (['cmd', 'command', 'meta', 'ctrl', 'control', 'mod'].includes(lowerToken)) {
    return 'Mod';
  }

  if (lowerToken === 'shift') {
    return 'Shift';
  }

  if (lowerToken === 'alt' || lowerToken === 'option') {
    return 'Alt';
  }

  if (lowerToken === 'esc') {
    return 'Escape';
  }

  if (lowerToken === 'space') {
    return 'Space';
  }

  if (lowerToken === 'slash') {
    return '/';
  }

  return lowerToken.length === 1 ? lowerToken.toUpperCase() : lowerToken[0].toUpperCase() + lowerToken.slice(1);
}

export function normalizeShortcut(shortcut: string) {
  const normalizedParts = shortcut
    .split('+')
    .map(normalizeKeyToken)
    .filter(Boolean);

  const modifiers = ['Mod', 'Shift', 'Alt'].filter((modifier) => normalizedParts.includes(modifier));
  const baseKey = normalizedParts.find((part) => !modifiers.includes(part));

  return [...modifiers, baseKey].filter(Boolean).join('+');
}

export function sanitizeShortcutMap(candidate?: Partial<Record<ShortcutActionId, string>> | null): ShortcutMap {
  const sanitized = { ...defaultShortcutMap };

  if (!candidate) {
    return sanitized;
  }

  for (const definition of shortcutRegistry) {
    const rawValue = candidate[definition.id];
    if (typeof rawValue === 'string' && rawValue.trim()) {
      sanitized[definition.id] = normalizeShortcut(rawValue);
    }
  }

  return sanitized;
}

function normalizeEventKey(key: string) {
  if (key === ' ') {
    return 'Space';
  }

  if (key === 'Esc') {
    return 'Escape';
  }

  if (key.length === 1) {
    return key.toUpperCase();
  }

  return key[0].toUpperCase() + key.slice(1).toLowerCase();
}

export function matchesShortcut(event: KeyboardEvent, shortcut: string) {
  const normalizedShortcut = normalizeShortcut(shortcut);

  if (!normalizedShortcut) {
    return false;
  }

  const tokens = normalizedShortcut.split('+');
  const requiresMod = tokens.includes('Mod');
  const requiresShift = tokens.includes('Shift');
  const requiresAlt = tokens.includes('Alt');
  const baseKey = tokens.find((token) => !['Mod', 'Shift', 'Alt'].includes(token));

  if (!baseKey) {
    return false;
  }

  if (requiresMod !== (event.metaKey || event.ctrlKey)) {
    return false;
  }

  if (requiresShift !== event.shiftKey) {
    return false;
  }

  if (requiresAlt !== event.altKey) {
    return false;
  }

  return normalizeEventKey(event.key) === baseKey;
}

export function formatShortcutForDisplay(shortcut: string, isMac: boolean) {
  return normalizeShortcut(shortcut)
    .replaceAll('Mod', isMac ? 'Cmd' : 'Ctrl')
    .replaceAll('Alt', isMac ? 'Option' : 'Alt')
    .replaceAll('Shift', 'Shift')
    .replaceAll('Space', 'Space');
}
