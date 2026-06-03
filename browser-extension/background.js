const extensionApi = globalThis.browser ?? globalThis.chrome;
const DEFAULT_APP_URL = 'http://localhost:3001';
const HIGHLIGHT_MENU_ID = 'petlacalli-add-highlight';

function normalizeAppUrl(rawValue) {
  const trimmed = (rawValue || '').trim() || DEFAULT_APP_URL;

  try {
    const url = new URL(trimmed);
    url.pathname = '/';
    url.hash = '';
    url.search = '';
    return url.toString().replace(/\/$/, '');
  } catch {
    return DEFAULT_APP_URL;
  }
}

function normalizeResourceUrl(rawUrl) {
  try {
    const parsed = new URL(rawUrl);
    parsed.hash = '';
    if ((parsed.protocol === 'https:' && parsed.port === '443') || (parsed.protocol === 'http:' && parsed.port === '80')) {
      parsed.port = '';
    }
    if (parsed.pathname.length > 1) {
      parsed.pathname = parsed.pathname.replace(/\/+$/, '');
    }
    parsed.searchParams.sort();
    return parsed.toString().replace(/\/$/, '');
  } catch {
    return rawUrl;
  }
}

async function readSettings() {
  const result = await extensionApi.storage.local.get(['appUrl']);
  return {
    appUrl: normalizeAppUrl(result.appUrl || DEFAULT_APP_URL),
  };
}

async function openPanelForCurrentWindow() {
  const [tab] = await extensionApi.tabs.query({ active: true, currentWindow: true });
  if (!tab?.windowId) return;
  await extensionApi.sidePanel.open({ windowId: tab.windowId });
}

async function fetchJson(url, init = {}) {
  const response = await fetch(url, {
    credentials: 'include',
    ...init,
  });
  const payload = await response.json().catch(() => ({}));

  if (!response.ok || payload.success === false) {
    throw new Error(payload.error || `HTTP ${response.status}`);
  }

  return payload;
}

async function findOrCreateResource(appUrl, tab) {
  const normalizedUrl = normalizeResourceUrl(tab.url || '');
  if (!normalizedUrl) {
    throw new Error('No URL available in current tab');
  }

  const listUrl = new URL('/api/bookmarks', appUrl);
  listUrl.searchParams.set('query', normalizedUrl);
  listUrl.searchParams.set('limit', '20');

  const listPayload = await fetchJson(listUrl.toString());
  const resources = Array.isArray(listPayload.data) ? listPayload.data : [];
  const existing = resources.find((item) => normalizeResourceUrl(item.url || '') === normalizedUrl);
  if (existing?.id) {
    return existing.id;
  }

  const createPayload = await fetchJson(new URL('/api/bookmarks', appUrl).toString(), {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      url: normalizedUrl,
      title: tab.title || undefined,
      tags: ['highlight'],
    }),
  });

  if (!createPayload?.data?.id) {
    throw new Error('Could not create resource');
  }

  return createPayload.data.id;
}

async function createHighlightFromSelection(selectionText, tab) {
  const { appUrl } = await readSettings();
  const bookmarkId = await findOrCreateResource(appUrl, tab);
  const text = (selectionText || '').trim();
  if (!text) {
    throw new Error('No text selected');
  }

  const note = tab?.title ? `Capturado desde extensión: ${tab.title}` : 'Capturado desde extensión';
  await fetchJson(new URL('/api/highlights', appUrl).toString(), {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      bookmarkId,
      text,
      note,
      color: '#FFEB3B',
    }),
  });
}

function setTemporaryBadge(text, color) {
  if (!extensionApi.action?.setBadgeText) return;
  extensionApi.action.setBadgeBackgroundColor({ color });
  extensionApi.action.setBadgeText({ text });
  setTimeout(() => {
    extensionApi.action.setBadgeText({ text: '' });
  }, 1800);
}

function setupContextMenu() {
  extensionApi.contextMenus.removeAll(() => {
    extensionApi.contextMenus.create({
      id: HIGHLIGHT_MENU_ID,
      title: 'Agregar highlight en Petlacalli',
      contexts: ['selection'],
    });
  });
}

extensionApi.runtime.onInstalled.addListener(() => {
  extensionApi.sidePanel.setPanelBehavior({ openPanelOnActionClick: true });
  setupContextMenu();
});

extensionApi.runtime.onStartup?.addListener(() => {
  setupContextMenu();
});

extensionApi.commands.onCommand.addListener(async (command) => {
  if (command !== '_execute_action') return;
  try {
    await openPanelForCurrentWindow();
  } catch (error) {
    console.error('Unable to open side panel', error);
  }
});

extensionApi.contextMenus.onClicked.addListener(async (info, tab) => {
  if (info.menuItemId !== HIGHLIGHT_MENU_ID) return;
  if (!tab?.url || !info.selectionText) return;

  try {
    await createHighlightFromSelection(info.selectionText, tab);
    setTemporaryBadge('OK', '#10b981');
  } catch (error) {
    console.error('Unable to create highlight from context menu', error);
    setTemporaryBadge('ERR', '#ef4444');
  }
});
