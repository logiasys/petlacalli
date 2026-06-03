'use client';

import * as React from 'react';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import {
  clearVaultMetadata,
  decryptSecretText,
  initializeVault,
  loadVaultMetadata,
  persistVaultMetadata,
  prepareVaultSetup,
  type SecretVaultMetadata,
  unlockVault,
  encryptSecretText,
} from '@/lib/secret-vault';

type VaultRequestMode = 'unlock' | 'setup';

type VaultRequest = {
  mode: VaultRequestMode;
  reason?: string;
};

type SecretVaultContextValue = {
  isConfigured: boolean;
  isUnlocked: boolean;
  canUseCredentialManager: boolean;
  requireUnlocked: (request?: Partial<VaultRequest>) => Promise<boolean>;
  lockVault: () => void;
  encryptSecret: (plaintext: string) => Promise<string>;
  decryptSecret: (payload: string | null | undefined) => Promise<string | null>;
  rotatePassphraseForSecrets: (
    newPassphrase: string,
    secrets: Array<{ id: string; payload: string | null | undefined }>
  ) => Promise<Array<{ id: string; payload: string }>>;
  savePassphraseHintToDevice: (passphrase: string) => Promise<boolean>;
  refreshVaultState: () => void;
  resetVault: () => void;
};

const SecretVaultContext = React.createContext<SecretVaultContextValue | null>(null);

export function SecretVaultProvider({ children }: { children: React.ReactNode }) {
  const [metadata, setMetadata] = React.useState<SecretVaultMetadata | null>(null);
  const [isUnlocked, setIsUnlocked] = React.useState(false);
  const [dialogOpen, setDialogOpen] = React.useState(false);
  const [dialogMode, setDialogMode] = React.useState<VaultRequestMode>('unlock');
  const [dialogReason, setDialogReason] = React.useState<string | undefined>();
  const [passphrase, setPassphrase] = React.useState('');
  const [confirmPassphrase, setConfirmPassphrase] = React.useState('');
  const [error, setError] = React.useState<string | null>(null);
  const keyRef = React.useRef<CryptoKey | null>(null);
  const pendingResolverRef = React.useRef<((value: boolean) => void) | null>(null);
  const canUseCredentialManager = React.useMemo(() => {
    if (typeof window === 'undefined') return false;
    const nav = window.navigator as Navigator & { credentials?: { store?: (credential: unknown) => Promise<unknown> } };
    return Boolean(nav.credentials && 'PasswordCredential' in window);
  }, []);

  const refreshVaultState = React.useCallback(() => {
    setMetadata(loadVaultMetadata());
    setIsUnlocked(Boolean(keyRef.current));
  }, []);

  React.useEffect(() => {
    refreshVaultState();
  }, [refreshVaultState]);

  const closeDialog = React.useCallback((result: boolean) => {
    pendingResolverRef.current?.(result);
    pendingResolverRef.current = null;
    setDialogOpen(false);
    setPassphrase('');
    setConfirmPassphrase('');
    setError(null);
    if (!result && !keyRef.current) {
      setIsUnlocked(false);
    }
  }, []);

  const requireUnlocked = React.useCallback(async (request?: Partial<VaultRequest>) => {
    if (keyRef.current) {
      return true;
    }

    const configured = Boolean(metadata || loadVaultMetadata());
    const mode = request?.mode || (configured ? 'unlock' : 'setup');
    setDialogMode(mode);
    setDialogReason(request?.reason);
    setDialogOpen(true);

    return new Promise<boolean>((resolve) => {
      pendingResolverRef.current = resolve;
    });
  }, [metadata]);

  const lockVault = React.useCallback(() => {
    keyRef.current = null;
    setIsUnlocked(false);
  }, []);

  const resetVault = React.useCallback(() => {
    clearVaultMetadata();
    keyRef.current = null;
    setMetadata(null);
    setIsUnlocked(false);
  }, []);

  const encryptSecret = React.useCallback(async (plaintext: string) => {
    if (!keyRef.current) {
      throw new Error('Vault locked');
    }

    return encryptSecretText(plaintext, keyRef.current);
  }, []);

  const decryptSecret = React.useCallback(async (payload: string | null | undefined) => {
    return decryptSecretText(payload, keyRef.current);
  }, []);

  const rotatePassphraseForSecrets = React.useCallback(
    async (newPassphrase: string, secrets: Array<{ id: string; payload: string | null | undefined }>) => {
      if (!keyRef.current) {
        throw new Error('Vault locked');
      }

      if (newPassphrase.trim().length < 8) {
        throw new Error('La nueva passphrase debe tener al menos 8 caracteres.');
      }

      const currentKey = keyRef.current;
      const prepared = await prepareVaultSetup(newPassphrase.trim());
      const updates: Array<{ id: string; payload: string }> = [];

      for (const secret of secrets) {
        const decrypted = await decryptSecretText(secret.payload, currentKey);
        const nextPayload = await encryptSecretText(decrypted || '', prepared.key);
        updates.push({ id: secret.id, payload: nextPayload });
      }

      persistVaultMetadata(prepared.metadata);
      keyRef.current = prepared.key;
      setMetadata(prepared.metadata);
      setIsUnlocked(true);
      return updates;
    },
    []
  );

  const savePassphraseHintToDevice = React.useCallback(
    async (passphrase: string) => {
      if (!canUseCredentialManager || !passphrase) {
        return false;
      }

      try {
        const PasswordCredentialCtor = (window as Window & {
          PasswordCredential?: new (data: {
            id: string;
            password: string;
            name?: string;
            iconURL?: string;
          }) => unknown;
        }).PasswordCredential;
        if (!PasswordCredentialCtor) {
          return false;
        }

        const credential = new PasswordCredentialCtor({
          id: 'petlacalli-vault',
          name: 'Petlacalli Vault',
          password: passphrase,
          iconURL: `${window.location.origin}/icons/icon-192x192.png`,
        });

        const nav = window.navigator as Navigator & { credentials?: { store?: (credential: unknown) => Promise<unknown> } };
        if (!nav.credentials?.store) {
          return false;
        }

        await nav.credentials.store(credential);
        return true;
      } catch {
        return false;
      }
    },
    [canUseCredentialManager]
  );

  const handleSubmit = React.useCallback(async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setError(null);

    if (dialogMode === 'setup') {
      if (passphrase.length < 8) {
        setError('Usa una passphrase de al menos 8 caracteres.');
        return;
      }

      if (passphrase !== confirmPassphrase) {
        setError('Las passphrases no coinciden.');
        return;
      }

      try {
        const result = await initializeVault(passphrase);
        keyRef.current = result.key;
        setMetadata(result.metadata);
        setIsUnlocked(true);
        closeDialog(true);
      } catch (submitError) {
        setError(submitError instanceof Error ? submitError.message : 'No se pudo crear la bóveda.');
      }
      return;
    }

    try {
      const result = await unlockVault(passphrase);
      keyRef.current = result.key;
      setMetadata(result.metadata);
      setIsUnlocked(true);
      closeDialog(true);
    } catch (submitError) {
      setError(submitError instanceof Error ? submitError.message : 'Passphrase inválida.');
    }
  }, [closeDialog, confirmPassphrase, dialogMode, passphrase]);

  const contextValue = React.useMemo<SecretVaultContextValue>(() => ({
    isConfigured: Boolean(metadata),
    isUnlocked,
    canUseCredentialManager,
    requireUnlocked,
    lockVault,
    encryptSecret,
    decryptSecret,
    rotatePassphraseForSecrets,
    savePassphraseHintToDevice,
    refreshVaultState,
    resetVault,
  }), [
    canUseCredentialManager,
    decryptSecret,
    encryptSecret,
    isUnlocked,
    lockVault,
    metadata,
    refreshVaultState,
    resetVault,
    requireUnlocked,
    rotatePassphraseForSecrets,
    savePassphraseHintToDevice,
  ]);

  return (
    <SecretVaultContext.Provider value={contextValue}>
      {children}

      <Dialog open={dialogOpen} onOpenChange={(open) => {
        if (!open) {
          closeDialog(false);
        } else {
          setDialogOpen(true);
        }
      }}>
        <DialogContent className="sm:max-w-[480px] border border-white/10 bg-slate-950 text-white">
          <form onSubmit={handleSubmit} className="space-y-4">
            <DialogHeader>
              <DialogTitle>{dialogMode === 'setup' ? 'Crear bóveda local' : 'Desbloquear bóveda'}</DialogTitle>
              <DialogDescription className="text-slate-300">
                {dialogReason || (dialogMode === 'setup'
                  ? 'La passphrase se usa para cifrar y descifrar secretos en este dispositivo.'
                  : 'Ingresa la passphrase local para ver o guardar secretos cifrados.')}
              </DialogDescription>
            </DialogHeader>

            <div className="space-y-2">
              <Label htmlFor="vault-passphrase">Passphrase</Label>
              <Input
                id="vault-passphrase"
                type="password"
                value={passphrase}
                onChange={(event) => setPassphrase(event.target.value)}
                autoComplete="current-password"
                className="border-white/10 bg-white/5"
                placeholder="Passphrase local"
              />
            </div>

            {dialogMode === 'setup' && (
              <div className="space-y-2">
                <Label htmlFor="vault-confirm">Confirmar passphrase</Label>
                <Input
                  id="vault-confirm"
                  type="password"
                  value={confirmPassphrase}
                  onChange={(event) => setConfirmPassphrase(event.target.value)}
                  autoComplete="new-password"
                  className="border-white/10 bg-white/5"
                  placeholder="Repite la passphrase"
                />
              </div>
            )}

            {error && <p className="text-sm text-rose-300">{error}</p>}

            <DialogFooter className="gap-2 sm:gap-0">
              <Button
                type="button"
                variant="outline"
                className="border-white/10 bg-white/5 text-white hover:bg-white/10"
                onClick={() => closeDialog(false)}
              >
                Cancelar
              </Button>
              <Button type="submit">
                {dialogMode === 'setup' ? 'Crear y guardar' : 'Desbloquear'}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
    </SecretVaultContext.Provider>
  );
}

export function useSecretVault() {
  const context = React.useContext(SecretVaultContext);
  if (!context) {
    throw new Error('useSecretVault must be used within SecretVaultProvider');
  }

  return context;
}
