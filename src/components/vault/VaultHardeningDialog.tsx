'use client';

import * as React from 'react';
import { Download, KeyRound, Lock, ShieldCheck } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle, DialogTrigger } from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { toast } from 'sonner';
import { loadVaultMetadata, isEncryptedSecretText } from '@/lib/secret-vault';
import {
  buildSecretRestorePlan,
  validateSecretRestorePayload,
  type SecretRestoreIssue,
  type SecretRestorePlan,
} from '@/lib/secret-restore';
import { createResource, updateResource } from '@/modules/resources/client';
import { useSecretVault } from './SecretVaultProvider';

type SecretResourceRecord = {
  id: string;
  title: string | null;
  url: string;
  notes: string | null;
  resourceType: string | null;
  createdAt: string;
  updatedAt: string;
  tags?: Array<{ id: string; name: string }>;
};

type SecretListPayload = {
  success?: boolean;
  error?: string;
  data?: SecretResourceRecord[];
  pagination?: {
    hasMore?: boolean;
  };
};

type SecretRestorePreview = {
  filename: string;
  plan: SecretRestorePlan;
  issues: SecretRestoreIssue[];
  isValid: boolean;
};

function downloadJson(filename: string, payload: unknown) {
  const blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  link.click();
  URL.revokeObjectURL(url);
}

async function loadAllSecrets() {
  const all: SecretResourceRecord[] = [];
  let page = 1;
  let hasMore = true;

  while (hasMore) {
    const response = await fetch(`/api/bookmarks?resourceType=secret&page=${page}&limit=200`, {
      credentials: 'include',
      cache: 'no-store',
    });
    const payload = (await response.json().catch(() => ({}))) as SecretListPayload;

    if (!response.ok || payload.success === false) {
      throw new Error(payload.error || `No se pudieron cargar secretos (page ${page})`);
    }

    if (Array.isArray(payload.data)) {
      all.push(...payload.data);
    }

    hasMore = Boolean(payload.pagination?.hasMore);
    page += 1;
  }

  return all;
}

async function readJsonFile(file: File): Promise<unknown> {
  const text = await file.text();
  try {
    return JSON.parse(text) as unknown;
  } catch {
    throw new Error('El archivo no es un JSON válido.');
  }
}

export function VaultHardeningDialog({ triggerClassName }: { triggerClassName?: string }) {
  const vault = useSecretVault();
  const [open, setOpen] = React.useState(false);
  const [isWorking, setIsWorking] = React.useState(false);
  const [newPassphrase, setNewPassphrase] = React.useState('');
  const [confirmPassphrase, setConfirmPassphrase] = React.useState('');
  const [rememberInDevice, setRememberInDevice] = React.useState(false);
  const [restorePreview, setRestorePreview] = React.useState<SecretRestorePreview | null>(null);
  const [restoreDryRun, setRestoreDryRun] = React.useState(true);
  const [secretStats, setSecretStats] = React.useState<{ total: number; encrypted: number }>({ total: 0, encrypted: 0 });

  const refreshSecretStats = React.useCallback(async () => {
    try {
      const secrets = await loadAllSecrets();
      setSecretStats({
        total: secrets.length,
        encrypted: secrets.filter((secret) => isEncryptedSecretText(secret.notes)).length,
      });
    } catch {
      setSecretStats({ total: 0, encrypted: 0 });
    }
  }, []);

  React.useEffect(() => {
    if (!open) return;
    void refreshSecretStats();
  }, [open, refreshSecretStats]);

  const handleRotatePassphrase = async () => {
    if (newPassphrase.trim().length < 8) {
      toast.error('La nueva passphrase debe tener al menos 8 caracteres');
      return;
    }
    if (newPassphrase !== confirmPassphrase) {
      toast.error('La confirmación de passphrase no coincide');
      return;
    }

    setIsWorking(true);
    try {
      const unlocked = await vault.requireUnlocked({
        mode: 'unlock',
        reason: 'rotar passphrase y reforzar seguridad',
      });
      if (!unlocked) {
        return;
      }

      const secrets = await loadAllSecrets();
      const updates = await vault.rotatePassphraseForSecrets(
        newPassphrase.trim(),
        secrets.map((secret) => ({ id: secret.id, payload: secret.notes }))
      );

      for (const update of updates) {
        await updateResource(update.id, { notes: update.payload });
      }

      if (rememberInDevice && vault.canUseCredentialManager) {
        const stored = await vault.savePassphraseHintToDevice(newPassphrase.trim());
        if (!stored) {
          toast.warning('No se pudo guardar la passphrase en el gestor del dispositivo');
        }
      }

      setNewPassphrase('');
      setConfirmPassphrase('');
      setRememberInDevice(false);
      await refreshSecretStats();
      toast.success(`Passphrase rotada y ${updates.length} secretos re-cifrados`);
    } catch (error) {
      toast.error(error instanceof Error ? error.message : 'No se pudo rotar la passphrase');
    } finally {
      setIsWorking(false);
    }
  };

  const handleExportEncrypted = async () => {
    setIsWorking(true);
    try {
      const secrets = await loadAllSecrets();
      const vaultMetadata = loadVaultMetadata();
      const payload = {
        format: 'petlacalli-secret-export.v1',
        exportedAt: new Date().toISOString(),
        encryption: 'client-aes-gcm',
        vaultMetadata,
        secrets: secrets.map((secret) => ({
          id: secret.id,
          title: secret.title,
          url: secret.url,
          resourceType: secret.resourceType,
          notes: secret.notes,
          tags: secret.tags?.map((tag) => tag.name) || [],
          createdAt: secret.createdAt,
          updatedAt: secret.updatedAt,
        })),
      };

      downloadJson(`petlacalli-secrets-encrypted-${Date.now()}.json`, payload);
      toast.success('Export seguro generado (valores cifrados)');
    } catch (error) {
      toast.error(error instanceof Error ? error.message : 'No se pudo exportar');
    } finally {
      setIsWorking(false);
    }
  };

  const handleExportRedacted = async () => {
    setIsWorking(true);
    try {
      const secrets = await loadAllSecrets();
      const payload = {
        format: 'petlacalli-secret-redacted.v1',
        exportedAt: new Date().toISOString(),
        secrets: secrets.map((secret) => ({
          id: secret.id,
          title: secret.title,
          url: secret.url,
          resourceType: secret.resourceType,
          notes: secret.notes ? '[REDACTED]' : null,
          tags: secret.tags?.map((tag) => tag.name) || [],
          createdAt: secret.createdAt,
          updatedAt: secret.updatedAt,
        })),
      };

      downloadJson(`petlacalli-secrets-redacted-${Date.now()}.json`, payload);
      toast.success('Export redacted generado');
    } catch (error) {
      toast.error(error instanceof Error ? error.message : 'No se pudo exportar');
    } finally {
      setIsWorking(false);
    }
  };

  const handleSecretRestoreFile = async (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (!file) {
      return;
    }

    setIsWorking(true);
    try {
      const payload = await readJsonFile(file);
      const validation = validateSecretRestorePayload(payload);
      const existingSecrets = validation.entries.length > 0 ? await loadAllSecrets() : [];
      const plan = buildSecretRestorePlan(validation.entries, existingSecrets);
      setRestorePreview({
        filename: file.name,
        plan,
        issues: validation.issues,
        isValid: validation.valid,
      });

      if (!validation.valid) {
        const issueCount = validation.issues.filter((issue) => issue.level === 'error').length;
        toast.error(`Import inválido: ${issueCount} error(es) detectados`);
      } else {
        toast.success('Archivo validado. Revisa el plan de restore.');
      }
    } catch (error) {
      setRestorePreview(null);
      toast.error(error instanceof Error ? error.message : 'No se pudo procesar el archivo');
    } finally {
      event.target.value = '';
      setIsWorking(false);
    }
  };

  const handleApplySecretRestore = async () => {
    if (!restorePreview) {
      toast.error('Primero selecciona un archivo de restore.');
      return;
    }

    if (!restorePreview.isValid) {
      toast.error('El archivo tiene errores de validación y no puede aplicarse.');
      return;
    }

    if (restoreDryRun) {
      toast.success(
        `Dry-run OK: crear ${restorePreview.plan.creates.length}, actualizar ${restorePreview.plan.updates.length}, sin cambios ${restorePreview.plan.unchanged.length}`
      );
      return;
    }

    setIsWorking(true);
    try {
      let appliedCreates = 0;
      let appliedUpdates = 0;

      for (const op of restorePreview.plan.creates) {
        const response = await createResource({
          url: op.entry.url,
          title: op.entry.title || 'Secret',
          notes: op.entry.notes || '',
          tags: op.entry.tags,
          resourceType: 'secret',
        });
        if (response.success === false) {
          throw new Error(response.error || `No se pudo crear secreto: ${op.entry.url}`);
        }
        appliedCreates += 1;
      }

      for (const op of restorePreview.plan.updates) {
        const response = await updateResource(op.id, {
          title: op.entry.title || 'Secret',
          notes: op.entry.notes || '',
          tags: op.entry.tags,
          resourceType: 'secret',
        });
        if (response.success === false) {
          throw new Error(response.error || `No se pudo actualizar secreto: ${op.entry.url}`);
        }
        appliedUpdates += 1;
      }

      await refreshSecretStats();
      toast.success(`Restore aplicado. Creados: ${appliedCreates}. Actualizados: ${appliedUpdates}.`);
      setRestorePreview(null);
    } catch (error) {
      toast.error(error instanceof Error ? error.message : 'No se pudo aplicar el restore');
    } finally {
      setIsWorking(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        <Button
          variant="ghost"
          className={triggerClassName || 'hidden md:flex items-center gap-2 border border-slate-200 bg-white text-slate-700 hover:bg-slate-100 dark:border-white/10 dark:bg-white/5 dark:text-slate-300 dark:hover:bg-white/10'}
        >
          <ShieldCheck className="h-4 w-4" />
          Vault
        </Button>
      </DialogTrigger>
      <DialogContent className="sm:max-w-2xl border border-slate-200 bg-white text-slate-900 dark:border-white/10 dark:bg-slate-950 dark:text-white">
        <DialogHeader>
          <DialogTitle>Hardening de bóveda</DialogTitle>
          <DialogDescription className="text-slate-500 dark:text-slate-300">
            Rotación de passphrase, export seguro y controles de cifrado para recursos secretos.
          </DialogDescription>
        </DialogHeader>

        <div className="grid gap-4 sm:grid-cols-2">
          <div className="rounded-xl border border-slate-200 bg-slate-50 p-3 dark:border-white/10 dark:bg-white/5">
            <p className="text-xs uppercase tracking-[0.16em] text-slate-500">Estado</p>
            <p className="mt-1 text-sm font-medium">{vault.isConfigured ? 'Bóveda configurada' : 'Bóveda sin configurar'}</p>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Secretos: {secretStats.total} · cifrados: {secretStats.encrypted}
            </p>
          </div>
          <div className="rounded-xl border border-slate-200 bg-slate-50 p-3 dark:border-white/10 dark:bg-white/5">
            <p className="text-xs uppercase tracking-[0.16em] text-slate-500">Integración dispositivo</p>
            <p className="mt-1 text-sm font-medium">
              {vault.canUseCredentialManager ? 'Credential Manager disponible' : 'Credential Manager no disponible'}
            </p>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Guardar passphrase en el gestor es opcional y experimental.
            </p>
          </div>
        </div>

        <div className="rounded-xl border border-slate-200 p-4 dark:border-white/10">
          <div className="mb-3 flex items-center gap-2">
            <KeyRound className="h-4 w-4 text-violet-500" />
            <p className="text-sm font-semibold">Rotar passphrase</p>
          </div>
          <div className="grid gap-3">
            <div className="space-y-1.5">
              <Label htmlFor="vault-new-passphrase">Nueva passphrase</Label>
              <Input
                id="vault-new-passphrase"
                type="password"
                value={newPassphrase}
                onChange={(event) => setNewPassphrase(event.target.value)}
                placeholder="Minimo 8 caracteres"
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="vault-confirm-passphrase">Confirmar nueva passphrase</Label>
              <Input
                id="vault-confirm-passphrase"
                type="password"
                value={confirmPassphrase}
                onChange={(event) => setConfirmPassphrase(event.target.value)}
                placeholder="Repite la nueva passphrase"
              />
            </div>
            <label className="flex items-center gap-2 text-xs text-slate-600 dark:text-slate-300">
              <input
                type="checkbox"
                checked={rememberInDevice}
                onChange={(event) => setRememberInDevice(event.target.checked)}
                disabled={!vault.canUseCredentialManager}
              />
              Guardar passphrase en Credential Manager (experimental)
            </label>
            <Button onClick={() => void handleRotatePassphrase()} disabled={isWorking}>
              <Lock className="mr-2 h-4 w-4" />
              Rotar passphrase y recifrar secretos
            </Button>
          </div>
        </div>

        <div className="rounded-xl border border-slate-200 p-4 dark:border-white/10">
          <div className="mb-3 flex items-center gap-2">
            <Download className="h-4 w-4 text-cyan-500" />
            <p className="text-sm font-semibold">Export seguro</p>
          </div>
          <div className="grid gap-2 sm:grid-cols-2">
            <Button variant="outline" onClick={() => void handleExportEncrypted()} disabled={isWorking}>
              Export cifrado
            </Button>
            <Button variant="outline" onClick={() => void handleExportRedacted()} disabled={isWorking}>
              Export redacted
            </Button>
          </div>
        </div>

        <div className="rounded-xl border border-slate-200 p-4 dark:border-white/10">
          <div className="mb-3 flex items-center gap-2">
            <Download className="h-4 w-4 text-emerald-500" />
            <p className="text-sm font-semibold">Restore seguro de secretos</p>
          </div>
          <div className="space-y-3">
            <div className="space-y-1.5">
              <Label htmlFor="vault-restore-file">Archivo de restore (.json)</Label>
              <Input
                id="vault-restore-file"
                type="file"
                accept="application/json,.json"
                onChange={(event) => void handleSecretRestoreFile(event)}
                disabled={isWorking}
              />
            </div>

            <label className="flex items-center gap-2 text-xs text-slate-600 dark:text-slate-300">
              <input
                type="checkbox"
                checked={restoreDryRun}
                onChange={(event) => setRestoreDryRun(event.target.checked)}
                disabled={isWorking}
              />
              Ejecutar en modo dry-run (solo validar y simular)
            </label>

            {restorePreview && (
              <div className="rounded-lg border border-slate-200 bg-slate-50 p-3 text-sm dark:border-white/10 dark:bg-white/5">
                <p className="font-medium text-slate-800 dark:text-slate-200">
                  Archivo: {restorePreview.filename}
                </p>
                <p className="mt-1 text-slate-600 dark:text-slate-300">
                  Plan: crear {restorePreview.plan.creates.length} · actualizar {restorePreview.plan.updates.length} · sin cambios {restorePreview.plan.unchanged.length}
                </p>
                {restorePreview.issues.length > 0 && (
                  <div className="mt-2 max-h-32 space-y-1 overflow-y-auto text-xs">
                    {restorePreview.issues.map((issue, index) => (
                      <p
                        key={`${issue.code}-${index}`}
                        className={issue.level === 'error' ? 'text-rose-600 dark:text-rose-300' : 'text-amber-600 dark:text-amber-300'}
                      >
                        [{issue.level}] {issue.message}
                      </p>
                    ))}
                  </div>
                )}
              </div>
            )}

            <Button onClick={() => void handleApplySecretRestore()} disabled={isWorking || !restorePreview}>
              {restoreDryRun ? 'Validar plan (dry-run)' : 'Aplicar restore'}
            </Button>
          </div>
        </div>

        <DialogFooter>
          <Button variant="outline" onClick={() => setOpen(false)}>
            Cerrar
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
