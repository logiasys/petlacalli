const extensionApi = globalThis.browser ?? globalThis.chrome;
const DEFAULT_APP_URL = 'http://localhost:3001';

const appUrlInput = document.getElementById('appUrl');
const bookmarkTitleInput = document.getElementById('bookmarkTitle');
const bookmarkUrlInput = document.getElementById('bookmarkUrl');
const bookmarkTagsInput = document.getElementById('bookmarkTags');
const bookmarkCollectionIdInput = document.getElementById('bookmarkCollectionId');
const bookmarkSpaceIdInput = document.getElementById('bookmarkSpaceId');
const bookmarkReadLaterInput = document.getElementById('bookmarkReadLater');
const bookmarkArchivedInput = document.getElementById('bookmarkArchived');
const saveButton = document.getElementById('saveButton');
const openAppButton = document.getElementById('openAppButton');
const statusBox = document.getElementById('status');
const basicTab = document.getElementById('basicTab');
const advancedTab = document.getElementById('advancedTab');
const settingsTab = document.getElementById('settingsTab');
const basicPanel = document.getElementById('basicPanel');
const advancedPanel = document.getElementById('advancedPanel');
const settingsPanel = document.getElementById('settingsPanel');

function setStatus(message, variant = 'default') {
  statusBox.textContent = message;
  statusBox.className = `status ${variant === 'default' ? '' : variant}`.trim();
}

function normalizeAppUrl(rawValue) {
  const fallback = DEFAULT_APP_URL;
  const trimmed = (rawValue || '').trim() || fallback;

  try {
    const url = new URL(trimmed);
    url.pathname = '/';
    url.hash = '';
    url.search = '';
    return url.toString().replace(/\/$/, '');
  } catch {
    return fallback;
  }
}

async function readSettings() {
  const result = await extensionApi.storage.local.get(['appUrl', 'defaultCollectionId', 'defaultSpaceId']);
  return {
    appUrl: normalizeAppUrl(result.appUrl || DEFAULT_APP_URL),
    defaultCollectionId: (result.defaultCollectionId || '').trim(),
    defaultSpaceId: (result.defaultSpaceId || '').trim(),
  };
}

async function writeSettings(appUrl, defaultCollectionId = '', defaultSpaceId = '') {
  await extensionApi.storage.local.set({
    appUrl: normalizeAppUrl(appUrl),
    defaultCollectionId: defaultCollectionId.trim(),
    defaultSpaceId: defaultSpaceId.trim(),
  });
}

async function loadCurrentTab() {
  const [tab] = await extensionApi.tabs.query({ active: true, currentWindow: true });

  if (!tab) {
    setStatus('No se pudo leer la pestana actual.', 'error');
    return;
  }

  bookmarkTitleInput.value = tab.title || '';
  bookmarkUrlInput.value = tab.url || '';
}

async function openApp() {
  const appUrl = normalizeAppUrl(appUrlInput.value);
  await writeSettings(appUrl, bookmarkCollectionIdInput.value, bookmarkSpaceIdInput.value);
  await extensionApi.tabs.create({ url: appUrl });
}

function activateTab(tabName) {
  const tabEntries = [
    [basicTab, basicPanel, 'basic'],
    [advancedTab, advancedPanel, 'advanced'],
    [settingsTab, settingsPanel, 'settings'],
  ];
  for (const [tab, panel, name] of tabEntries) {
    tab.classList.toggle('active', name === tabName);
    panel.classList.toggle('active', name === tabName);
  }
}

async function saveBookmark() {
  const appUrl = normalizeAppUrl(appUrlInput.value);
  const bookmarkUrl = bookmarkUrlInput.value.trim();
  const title = bookmarkTitleInput.value.trim();
  const notesPrefix = bookmarkArchivedInput.checked ? '[PENDING-ARCHIVE] ' : '';
  const notes = notesPrefix + (bookmarkSpaceIdInput.value.trim() ? `space:${bookmarkSpaceIdInput.value.trim()}` : '');
  const collectionId = bookmarkCollectionIdInput.value.trim();
  const tags = bookmarkTagsInput.value
    .split(',')
    .map((tag) => tag.trim().toLowerCase())
    .filter(Boolean);

  if (!bookmarkUrl) {
    setStatus('La URL de la pestana es obligatoria.', 'error');
    return;
  }

  saveButton.disabled = true;
  setStatus('Guardando bookmark en Petlacalli...');

  try {
    await writeSettings(appUrl, collectionId, bookmarkSpaceIdInput.value);

    const response = await fetch(new URL('/api/bookmarks', appUrl).toString(), {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        url: bookmarkUrl,
        title: title || undefined,
        notes: notes || undefined,
        collectionId: collectionId || undefined,
        tags: tags.length > 0 ? tags : undefined,
        readLater: bookmarkReadLaterInput.checked,
      }),
    });

    const result = await response.json();

    if (response.ok && result.success) {
      setStatus('Bookmark guardado correctamente.', 'success');
      return;
    }

    if (result?.error?.includes('already exists')) {
      setStatus('Ese bookmark ya existia en tu biblioteca.', 'success');
      return;
    }

    setStatus(result?.error || 'No se pudo guardar el bookmark.', 'error');
  } catch (error) {
    setStatus('No se pudo conectar con Petlacalli. Revisa la URL de la app.', 'error');
    console.error(error);
  } finally {
    saveButton.disabled = false;
  }
}

async function init() {
  const settings = await readSettings();
  appUrlInput.value = settings.appUrl;
  bookmarkCollectionIdInput.value = settings.defaultCollectionId;
  bookmarkSpaceIdInput.value = settings.defaultSpaceId;
  await loadCurrentTab();
  activateTab('basic');
  setStatus('Listo para guardar la pestana actual.');
}

saveButton.addEventListener('click', () => {
  void saveBookmark();
});

openAppButton.addEventListener('click', () => {
  void openApp();
});
basicTab.addEventListener('click', () => activateTab('basic'));
advancedTab.addEventListener('click', () => activateTab('advanced'));
settingsTab.addEventListener('click', () => activateTab('settings'));

document.addEventListener('DOMContentLoaded', () => {
  void init();
});
