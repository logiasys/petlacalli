const extensionApi = globalThis.browser ?? globalThis.chrome;
const DEFAULT_APP_URL = 'http://localhost:3001';

const captureTab = document.getElementById('captureTab');
const advancedTab = document.getElementById('advancedTab');
const settingsTab = document.getElementById('settingsTab');
const capturePanel = document.getElementById('capturePanel');
const advancedPanel = document.getElementById('advancedPanel');
const settingsPanel = document.getElementById('settingsPanel');

const appUrlInput = document.getElementById('appUrl');
const resourceTitleInput = document.getElementById('resourceTitle');
const resourceUrlInput = document.getElementById('resourceUrl');
const resourceTagsInput = document.getElementById('resourceTags');
const resourceNotesInput = document.getElementById('resourceNotes');
const resourceTypeInput = document.getElementById('resourceType');
const resourceCollectionIdInput = document.getElementById('resourceCollectionId');
const resourceSpaceIdInput = document.getElementById('resourceSpaceId');
const defaultCollectionIdInput = document.getElementById('defaultCollectionId');
const defaultSpaceIdInput = document.getElementById('defaultSpaceId');
const readLaterInput = document.getElementById('readLater');
const archiveOnSaveInput = document.getElementById('archiveOnSave');

const saveResourceButton = document.getElementById('saveResourceButton');
const saveSettingsButton = document.getElementById('saveSettingsButton');
const openAppButton = document.getElementById('openAppButton');
const reloadCatalogButton = document.getElementById('reloadCatalogButton');
const pasteClipboardButton = document.getElementById('pasteClipboardButton');
const statusBox = document.getElementById('status');

function setStatus(message, variant = 'default') {
  statusBox.textContent = message;
  statusBox.className = `status ${variant === 'default' ? '' : variant}`.trim();
}

function normalizeAppUrl(rawValue) {
  const trimmed = (rawValue || '').trim() || DEFAULT_APP_URL;

  try {
    const url = new URL(trimmed);
    url.pathname = '/';
    url.search = '';
    url.hash = '';
    return url.toString().replace(/\/$/, '');
  } catch {
    return DEFAULT_APP_URL;
  }
}

function parseTags(rawValue) {
  return rawValue
    .split(',')
    .map((tag) => tag.trim().toLowerCase())
    .filter(Boolean);
}

function isHttpUrl(value) {
  try {
    const parsed = new URL(value);
    return parsed.protocol === 'http:' || parsed.protocol === 'https:';
  } catch {
    return false;
  }
}

function setSelectOptions(selectNode, options, emptyLabel) {
  const previousValue = selectNode.value;
  selectNode.innerHTML = '';

  const emptyOption = document.createElement('option');
  emptyOption.value = '';
  emptyOption.textContent = emptyLabel;
  selectNode.appendChild(emptyOption);

  for (const option of options) {
    const node = document.createElement('option');
    node.value = option.id;
    node.textContent = option.name;
    selectNode.appendChild(node);
  }

  if (previousValue && options.some((option) => option.id === previousValue)) {
    selectNode.value = previousValue;
  }
}

function activateTab(tabName) {
  const entries = [
    [captureTab, capturePanel, 'capture'],
    [advancedTab, advancedPanel, 'advanced'],
    [settingsTab, settingsPanel, 'settings'],
  ];

  for (const [tabNode, panelNode, name] of entries) {
    tabNode.classList.toggle('active', name === tabName);
    panelNode.classList.toggle('active', name === tabName);
  }
}

async function readSettings() {
  const result = await extensionApi.storage.local.get([
    'appUrl',
    'defaultCollectionId',
    'defaultSpaceId',
    'lastResourceType',
  ]);

  return {
    appUrl: normalizeAppUrl(result.appUrl || DEFAULT_APP_URL),
    defaultCollectionId: (result.defaultCollectionId || '').trim(),
    defaultSpaceId: (result.defaultSpaceId || '').trim(),
    lastResourceType: (result.lastResourceType || 'link').trim(),
  };
}

async function writeSettings(nextSettings) {
  await extensionApi.storage.local.set({
    appUrl: normalizeAppUrl(nextSettings.appUrl || DEFAULT_APP_URL),
    defaultCollectionId: (nextSettings.defaultCollectionId || '').trim(),
    defaultSpaceId: (nextSettings.defaultSpaceId || '').trim(),
    lastResourceType: (nextSettings.lastResourceType || 'link').trim(),
  });
}

async function fetchJson(url) {
  const response = await fetch(url, {
    credentials: 'include',
  });
  const result = await response.json().catch(() => ({}));

  if (!response.ok || result.success === false) {
    throw new Error(result.error || `Request failed: ${response.status}`);
  }

  return result;
}

async function loadCurrentTab() {
  const [tab] = await extensionApi.tabs.query({ active: true, currentWindow: true });
  if (!tab) return;

  resourceTitleInput.value = tab.title || '';

  const rawUrl = tab.url || '';
  if (isHttpUrl(rawUrl)) {
    resourceUrlInput.value = rawUrl;
    return;
  }

  if (!resourceUrlInput.value.trim()) {
    resourceUrlInput.placeholder = 'URL no disponible en esta pestaña';
  }
}

async function loadCatalogs(appUrl) {
  const [collectionsResult, spacesResult] = await Promise.allSettled([
    fetchJson(new URL('/api/collections', appUrl).toString()),
    fetchJson(new URL('/api/spaces', appUrl).toString()),
  ]);

  const collections =
    collectionsResult.status === 'fulfilled' && Array.isArray(collectionsResult.value.data)
      ? collectionsResult.value.data
      : [];
  const spaces =
    spacesResult.status === 'fulfilled' && Array.isArray(spacesResult.value.data)
      ? spacesResult.value.data
      : [];

  setSelectOptions(resourceCollectionIdInput, collections, 'Sin colección');
  setSelectOptions(defaultCollectionIdInput, collections, 'Ninguna');
  setSelectOptions(resourceSpaceIdInput, spaces, 'Sin espacio');
  setSelectOptions(defaultSpaceIdInput, spaces, 'Ninguno');

  if (collectionsResult.status === 'rejected' || spacesResult.status === 'rejected') {
    setStatus('No se pudo cargar parte del catálogo (colecciones/espacios).', 'warning');
  }
}

async function applyDefaults() {
  const settings = await readSettings();
  appUrlInput.value = settings.appUrl;
  resourceTypeInput.value = settings.lastResourceType || 'link';

  await loadCatalogs(settings.appUrl);
  resourceCollectionIdInput.value = settings.defaultCollectionId;
  defaultCollectionIdInput.value = settings.defaultCollectionId;
  resourceSpaceIdInput.value = settings.defaultSpaceId;
  defaultSpaceIdInput.value = settings.defaultSpaceId;
}

async function saveSettings() {
  const appUrl = normalizeAppUrl(appUrlInput.value);
  const defaultCollectionId = defaultCollectionIdInput.value.trim();
  const defaultSpaceId = defaultSpaceIdInput.value.trim();

  saveSettingsButton.disabled = true;
  try {
    await writeSettings({
      appUrl,
      defaultCollectionId,
      defaultSpaceId,
      lastResourceType: resourceTypeInput.value || 'link',
    });

    resourceCollectionIdInput.value = defaultCollectionId;
    resourceSpaceIdInput.value = defaultSpaceId;
    setStatus('Configuración guardada.', 'success');
  } catch (error) {
    setStatus('No se pudo guardar la configuración.', 'error');
    console.error(error);
  } finally {
    saveSettingsButton.disabled = false;
  }
}

async function saveResource() {
  const appUrl = normalizeAppUrl(appUrlInput.value);
  const url = resourceUrlInput.value.trim();
  const title = resourceTitleInput.value.trim();
  const notes = resourceNotesInput.value.trim();
  const tags = parseTags(resourceTagsInput.value);
  const collectionId = resourceCollectionIdInput.value.trim();
  const spaceId = resourceSpaceIdInput.value.trim();
  const resourceType = resourceTypeInput.value || 'link';

  if (!url && resourceType !== 'secret') {
    setStatus('URL requerida para recursos no secretos.', 'error');
    return;
  }

  saveResourceButton.disabled = true;
  setStatus('Guardando recurso...');

  try {
    await writeSettings({
      appUrl,
      defaultCollectionId: defaultCollectionIdInput.value.trim() || collectionId,
      defaultSpaceId: defaultSpaceIdInput.value.trim() || spaceId,
      lastResourceType: resourceType,
    });

    const payload = {
      url,
      title: title || undefined,
      notes: notes || undefined,
      tags: tags.length > 0 ? tags : undefined,
      collectionId: collectionId || undefined,
      readLater: readLaterInput.checked,
      isArchived: archiveOnSaveInput.checked,
      resourceType,
    };

    const response = await fetch(new URL('/api/bookmarks', appUrl).toString(), {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      credentials: 'include',
      body: JSON.stringify(payload),
    });
    const result = await response.json().catch(() => ({}));

    let bookmarkId = result?.data?.id || null;

    if (!response.ok || result.success === false) {
      if (result?.error?.includes('already exists') && result?.data?.id) {
        bookmarkId = result.data.id;
      } else {
        throw new Error(result?.error || 'No se pudo guardar el recurso');
      }
    }

    if (spaceId && bookmarkId) {
      await fetch(new URL('/api/space-items', appUrl).toString(), {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'include',
        body: JSON.stringify({
          spaceId,
          bookmarkId,
        }),
      });
    }

    setStatus(spaceId ? 'Recurso guardado y agregado al espacio.' : 'Recurso guardado correctamente.', 'success');
  } catch (error) {
    setStatus('Error guardando recurso. Revisa URL/configuración.', 'error');
    console.error(error);
  } finally {
    saveResourceButton.disabled = false;
  }
}

async function pasteClipboardUrl() {
  try {
    const clipboard = await navigator.clipboard.readText();
    if (!clipboard || !isHttpUrl(clipboard.trim())) {
      setStatus('El portapapeles no contiene una URL válida.', 'warning');
      return;
    }
    resourceUrlInput.value = clipboard.trim();
    setStatus('URL pegada desde portapapeles.', 'success');
  } catch (error) {
    setStatus('No se pudo leer el portapapeles en este contexto.', 'warning');
    console.error(error);
  }
}

async function openApp() {
  const appUrl = normalizeAppUrl(appUrlInput.value);
  await writeSettings({
    appUrl,
    defaultCollectionId: defaultCollectionIdInput.value.trim(),
    defaultSpaceId: defaultSpaceIdInput.value.trim(),
    lastResourceType: resourceTypeInput.value || 'link',
  });
  await extensionApi.tabs.create({ url: appUrl });
}

async function init() {
  activateTab('capture');
  await applyDefaults();
  await loadCurrentTab();
  setStatus('Listo para capturar.');
}

captureTab.addEventListener('click', () => activateTab('capture'));
advancedTab.addEventListener('click', () => activateTab('advanced'));
settingsTab.addEventListener('click', () => activateTab('settings'));
saveResourceButton.addEventListener('click', () => {
  void saveResource();
});
saveSettingsButton.addEventListener('click', () => {
  void saveSettings();
});
openAppButton.addEventListener('click', () => {
  void openApp();
});
reloadCatalogButton.addEventListener('click', () => {
  void loadCatalogs(normalizeAppUrl(appUrlInput.value));
});
pasteClipboardButton.addEventListener('click', () => {
  void pasteClipboardUrl();
});
appUrlInput.addEventListener('change', () => {
  void loadCatalogs(normalizeAppUrl(appUrlInput.value));
});

document.addEventListener('DOMContentLoaded', () => {
  void init();
});
