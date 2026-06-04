const SECRET_PAYLOAD_PREFIX = 'petlacalli-secret-v1:';
const VAULT_STORAGE_KEY = 'petlacalli.secret-vault.v1';
const VAULT_CHECK_PLAINTEXT = 'petlacalli-vault-check';
const DEFAULT_ITERATIONS = 310000;

type Base64Like = string;

export interface SecretVaultMetadata {
  version: 1;
  salt: Base64Like;
  iterations: number;
  verifier: string;
}

interface SecretVaultEnvelope {
  v: 1;
  iv: Base64Like;
  ciphertext: Base64Like;
}

export interface VaultSetupResult {
  metadata: SecretVaultMetadata;
  key: CryptoKey;
}

export interface VaultKeyBundle {
  metadata: SecretVaultMetadata;
  key: CryptoKey;
}

function getTextEncoder() {
  return new TextEncoder();
}

function getTextDecoder() {
  return new TextDecoder();
}

function toBase64(bytes: Uint8Array) {
  if (typeof Buffer !== 'undefined') {
    return Buffer.from(bytes).toString('base64');
  }

  let binary = '';
  bytes.forEach((byte) => {
    binary += String.fromCharCode(byte);
  });
  return btoa(binary);
}

function fromBase64(value: string) {
  if (typeof Buffer !== 'undefined') {
    return Uint8Array.from(Buffer.from(value, 'base64'));
  }

  const binary = atob(value);
  const bytes = new Uint8Array(binary.length);
  for (let index = 0; index < binary.length; index += 1) {
    bytes[index] = binary.charCodeAt(index);
  }
  return bytes;
}

function getCrypto() {
  if (!globalThis.crypto?.subtle) {
    throw new Error('Web Crypto API is not available in this environment');
  }

  return globalThis.crypto;
}

function getRandomBytes(length: number) {
  const bytes = new Uint8Array(length);
  getCrypto().getRandomValues(bytes);
  return bytes;
}

function serializeEnvelope(envelope: SecretVaultEnvelope) {
  return `${SECRET_PAYLOAD_PREFIX}${toBase64(getTextEncoder().encode(JSON.stringify(envelope)))}`;
}

function deserializeEnvelope(value: string): SecretVaultEnvelope | null {
  if (!value.startsWith(SECRET_PAYLOAD_PREFIX)) {
    return null;
  }

  try {
    const json = getTextDecoder().decode(fromBase64(value.slice(SECRET_PAYLOAD_PREFIX.length)));
    const parsed = JSON.parse(json) as Partial<SecretVaultEnvelope>;
    if (parsed?.v !== 1 || typeof parsed.iv !== 'string' || typeof parsed.ciphertext !== 'string') {
      return null;
    }
    return parsed as SecretVaultEnvelope;
  } catch {
    return null;
  }
}

async function importPassphrase(passphrase: string) {
  return getCrypto().subtle.importKey(
    'raw',
    getTextEncoder().encode(passphrase),
    'PBKDF2',
    false,
    ['deriveKey']
  );
}

async function deriveAesKey(passphrase: string, salt: Uint8Array, iterations: number) {
  const baseKey = await importPassphrase(passphrase);
  const normalizedSalt = Uint8Array.from(salt);
  return getCrypto().subtle.deriveKey(
    {
      name: 'PBKDF2',
      salt: normalizedSalt,
      iterations,
      hash: 'SHA-256',
    },
    baseKey,
    { name: 'AES-GCM', length: 256 },
    false,
    ['encrypt', 'decrypt']
  );
}

async function encryptRaw(plaintext: string, key: CryptoKey) {
  const iv = getRandomBytes(12);
  const ciphertext = await getCrypto().subtle.encrypt(
    { name: 'AES-GCM', iv },
    key,
    getTextEncoder().encode(plaintext)
  );

  return serializeEnvelope({
    v: 1,
    iv: toBase64(iv),
    ciphertext: toBase64(new Uint8Array(ciphertext)),
  });
}

async function decryptRaw(payload: string, key: CryptoKey) {
  const envelope = deserializeEnvelope(payload);
  if (!envelope) {
    return payload;
  }

  const plaintext = await getCrypto().subtle.decrypt(
    {
      name: 'AES-GCM',
      iv: fromBase64(envelope.iv),
    },
    key,
    fromBase64(envelope.ciphertext)
  );

  return getTextDecoder().decode(plaintext);
}

function getStoredVaultMetadata() {
  if (typeof window === 'undefined') {
    return null;
  }

  const raw = window.localStorage.getItem(VAULT_STORAGE_KEY);
  if (!raw) {
    return null;
  }

  try {
    const parsed = JSON.parse(raw) as Partial<SecretVaultMetadata>;
    if (parsed?.version !== 1 || typeof parsed.salt !== 'string' || typeof parsed.verifier !== 'string') {
      return null;
    }
    return {
      version: 1,
      salt: parsed.salt,
      iterations: typeof parsed.iterations === 'number' ? parsed.iterations : DEFAULT_ITERATIONS,
      verifier: parsed.verifier,
    } satisfies SecretVaultMetadata;
  } catch {
    return null;
  }
}

function setStoredVaultMetadata(metadata: SecretVaultMetadata | null) {
  if (typeof window === 'undefined') {
    return;
  }

  if (!metadata) {
    window.localStorage.removeItem(VAULT_STORAGE_KEY);
    return;
  }

  window.localStorage.setItem(VAULT_STORAGE_KEY, JSON.stringify(metadata));
}

export function persistVaultMetadata(metadata: SecretVaultMetadata | null) {
  setStoredVaultMetadata(metadata);
}

export function loadVaultMetadata() {
  return getStoredVaultMetadata();
}

export function hasVaultMetadata() {
  return Boolean(getStoredVaultMetadata());
}

export function clearVaultMetadata() {
  setStoredVaultMetadata(null);
}

export async function initializeVault(passphrase: string): Promise<VaultSetupResult> {
  const prepared = await prepareVaultSetup(passphrase);
  setStoredVaultMetadata(prepared.metadata);
  return prepared;
}

export async function prepareVaultSetup(passphrase: string): Promise<VaultKeyBundle> {
  const salt = getRandomBytes(16);
  const key = await deriveAesKey(passphrase, salt, DEFAULT_ITERATIONS);
  const verifier = await encryptRaw(VAULT_CHECK_PLAINTEXT, key);
  const metadata: SecretVaultMetadata = {
    version: 1,
    salt: toBase64(salt),
    iterations: DEFAULT_ITERATIONS,
    verifier,
  };

  return { metadata, key };
}

export async function unlockVault(passphrase: string): Promise<VaultSetupResult> {
  const metadata = getStoredVaultMetadata();
  if (!metadata) {
    throw new Error('Vault not configured');
  }

  const key = await deriveAesKey(passphrase, fromBase64(metadata.salt), metadata.iterations);
  try {
    const verifierPlaintext = await decryptRaw(metadata.verifier, key);
    if (verifierPlaintext !== VAULT_CHECK_PLAINTEXT) {
      throw new Error('Passphrase incorrect');
    }
  } catch {
    throw new Error('Passphrase incorrect');
  }

  return { metadata, key };
}

export async function encryptSecretText(plaintext: string, key: CryptoKey) {
  return encryptRaw(plaintext, key);
}

export async function decryptSecretText(payload: string | null | undefined, key: CryptoKey | null) {
  if (!payload) {
    return null;
  }

  const envelope = deserializeEnvelope(payload);
  if (!envelope) {
    return payload;
  }

  if (!key) {
    return null;
  }

  return decryptRaw(payload, key);
}

export function isEncryptedSecretText(value: string | null | undefined) {
  return Boolean(value && value.startsWith(SECRET_PAYLOAD_PREFIX));
}
