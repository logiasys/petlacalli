import { describe, expect, it, beforeEach } from 'vitest';
import {
  clearVaultMetadata,
  decryptSecretText,
  encryptSecretText,
  initializeVault,
  loadVaultMetadata,
  persistVaultMetadata,
  prepareVaultSetup,
  unlockVault,
} from '@/lib/secret-vault';

describe('secret vault', () => {
  beforeEach(() => {
    clearVaultMetadata();
  });

  it('encrypts and decrypts a secret payload with the same passphrase', async () => {
    const setup = await initializeVault('super-secret-passphrase');
    expect(setup.metadata.verifier).toContain('petlacalli-secret-v1:');

    const decryptedSetup = await unlockVault('super-secret-passphrase');
    const ciphertext = await encryptSecretText('ssh-ed25519 AAAAC3NzaC1lZDI1NTE5AAAAItest', decryptedSetup.key);
    expect(ciphertext).toContain('petlacalli-secret-v1:');

    const decrypted = await decryptSecretText(ciphertext, decryptedSetup.key);
    expect(decrypted).toBe('ssh-ed25519 AAAAC3NzaC1lZDI1NTE5AAAAItest');
  });

  it('rejects an incorrect passphrase', async () => {
    await initializeVault('correct-passphrase');
    await expect(unlockVault('wrong-passphrase')).rejects.toThrow(/Passphrase incorrect/i);
    expect(loadVaultMetadata()).not.toBeNull();
  });

  it('can prepare vault metadata before persisting it', async () => {
    const prepared = await prepareVaultSetup('rotated-passphrase');
    expect(loadVaultMetadata()).toBeNull();

    persistVaultMetadata(prepared.metadata);
    const unlocked = await unlockVault('rotated-passphrase');
    const ciphertext = await encryptSecretText('token-123', unlocked.key);
    const plaintext = await decryptSecretText(ciphertext, unlocked.key);
    expect(plaintext).toBe('token-123');
  });
});
