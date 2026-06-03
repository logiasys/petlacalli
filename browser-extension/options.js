const extensionApi = globalThis.browser ?? globalThis.chrome;
const DEFAULT_APP_URL = 'http://localhost:3001';

const appUrlInput = document.getElementById('appUrl');
const saveSettingsButton = document.getElementById('saveSettingsButton');
const openAppLink = document.getElementById('openAppLink');
const statusBox = document.getElementById('status');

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

async function init() {
  const result = await extensionApi.storage.local.get(['appUrl']);
  const appUrl = normalizeAppUrl(result.appUrl || DEFAULT_APP_URL);

  appUrlInput.value = appUrl;
  openAppLink.href = appUrl;
  statusBox.textContent = `URL actual: ${appUrl}`;
}

saveSettingsButton.addEventListener('click', async () => {
  const appUrl = normalizeAppUrl(appUrlInput.value);
  await extensionApi.storage.local.set({ appUrl });
  openAppLink.href = appUrl;
  statusBox.textContent = `Configuracion guardada: ${appUrl}`;
});

document.addEventListener('DOMContentLoaded', () => {
  void init();
});
