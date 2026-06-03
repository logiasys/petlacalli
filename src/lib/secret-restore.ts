import { isEncryptedSecretText } from '@/lib/secret-vault';

export const SECRET_RESTORE_FORMAT = 'petlacalli-secret-export.v1';

export interface SecretRestoreIssue {
  level: 'error' | 'warning';
  code:
    | 'invalid-payload'
    | 'invalid-format'
    | 'invalid-secret-entry'
    | 'missing-url'
    | 'unencrypted-notes'
    | 'duplicate-url';
  message: string;
  index?: number;
}

export interface SecretRestoreCandidate {
  sourceIndex: number;
  importId: string | null;
  title: string | null;
  url: string;
  notes: string | null;
  tags: string[];
}

export interface SecretRestoreValidationResult {
  valid: boolean;
  entries: SecretRestoreCandidate[];
  issues: SecretRestoreIssue[];
}

export interface ExistingSecretRecord {
  id: string;
  title: string | null;
  url: string;
  notes: string | null;
  tags?: Array<{ name: string }>;
}

export interface SecretRestoreCreateOperation {
  kind: 'create';
  entry: SecretRestoreCandidate;
}

export interface SecretRestoreUpdateOperation {
  kind: 'update';
  id: string;
  entry: SecretRestoreCandidate;
}

export interface SecretRestorePlan {
  creates: SecretRestoreCreateOperation[];
  updates: SecretRestoreUpdateOperation[];
  unchanged: SecretRestoreCandidate[];
}

type ImportedSecretEntry = {
  id?: unknown;
  title?: unknown;
  url?: unknown;
  notes?: unknown;
  tags?: unknown;
};

function asRecord(value: unknown): Record<string, unknown> | null {
  if (!value || typeof value !== 'object' || Array.isArray(value)) {
    return null;
  }
  return value as Record<string, unknown>;
}

function normalizeTagList(rawTags: unknown): string[] {
  if (!Array.isArray(rawTags)) {
    return [];
  }

  const seen = new Set<string>();
  const normalized: string[] = [];
  for (const tag of rawTags) {
    if (typeof tag !== 'string') {
      continue;
    }
    const trimmed = tag.trim();
    if (!trimmed) {
      continue;
    }
    const lower = trimmed.toLowerCase();
    if (seen.has(lower)) {
      continue;
    }
    seen.add(lower);
    normalized.push(trimmed);
  }
  return normalized;
}

export function validateSecretRestorePayload(payload: unknown): SecretRestoreValidationResult {
  const root = asRecord(payload);
  const issues: SecretRestoreIssue[] = [];

  if (!root) {
    return {
      valid: false,
      entries: [],
      issues: [
        {
          level: 'error',
          code: 'invalid-payload',
          message: 'El archivo no contiene un objeto JSON válido.',
        },
      ],
    };
  }

  if (root.format !== SECRET_RESTORE_FORMAT) {
    issues.push({
      level: 'error',
      code: 'invalid-format',
      message: `Formato no soportado. Se esperaba ${SECRET_RESTORE_FORMAT}.`,
    });
  }

  if (!Array.isArray(root.secrets)) {
    issues.push({
      level: 'error',
      code: 'invalid-payload',
      message: 'La propiedad secrets debe ser un arreglo.',
    });
    return {
      valid: false,
      entries: [],
      issues,
    };
  }

  const byUrl = new Map<string, SecretRestoreCandidate>();
  root.secrets.forEach((entry, index) => {
    const record = asRecord(entry as ImportedSecretEntry);
    if (!record) {
      issues.push({
        level: 'error',
        code: 'invalid-secret-entry',
        message: 'Entrada de secreto inválida.',
        index,
      });
      return;
    }

    if (typeof record.url !== 'string' || !record.url.trim()) {
      issues.push({
        level: 'error',
        code: 'missing-url',
        message: 'Cada secreto debe incluir una URL.',
        index,
      });
      return;
    }

    const normalizedUrl = record.url.trim();
    const notesValue = typeof record.notes === 'string' ? record.notes : null;
    if (notesValue && !isEncryptedSecretText(notesValue)) {
      issues.push({
        level: 'error',
        code: 'unencrypted-notes',
        message: 'Se detectó un secreto sin cifrado válido.',
        index,
      });
      return;
    }

    const normalized: SecretRestoreCandidate = {
      sourceIndex: index,
      importId: typeof record.id === 'string' && record.id.trim() ? record.id.trim() : null,
      title: typeof record.title === 'string' && record.title.trim() ? record.title.trim() : null,
      url: normalizedUrl,
      notes: notesValue,
      tags: normalizeTagList(record.tags),
    };

    if (byUrl.has(normalized.url)) {
      issues.push({
        level: 'warning',
        code: 'duplicate-url',
        message: `URL duplicada en import, se conservará la última entrada: ${normalized.url}`,
        index,
      });
    }
    byUrl.set(normalized.url, normalized);
  });

  const entries = Array.from(byUrl.values());
  const hasErrors = issues.some((issue) => issue.level === 'error');

  return {
    valid: !hasErrors && entries.length > 0,
    entries,
    issues,
  };
}

function equalTagSet(a: string[], b: string[]) {
  if (a.length !== b.length) {
    return false;
  }
  const lhs = new Set(a.map((tag) => tag.toLowerCase()));
  for (const tag of b) {
    if (!lhs.has(tag.toLowerCase())) {
      return false;
    }
  }
  return true;
}

export function buildSecretRestorePlan(
  entries: SecretRestoreCandidate[],
  existingSecrets: ExistingSecretRecord[]
): SecretRestorePlan {
  const byUrl = new Map(existingSecrets.map((secret) => [secret.url, secret]));
  const byId = new Map(existingSecrets.map((secret) => [secret.id, secret]));

  const plan: SecretRestorePlan = {
    creates: [],
    updates: [],
    unchanged: [],
  };

  for (const entry of entries) {
    const existing =
      (entry.importId ? byId.get(entry.importId) : null)
      || byUrl.get(entry.url);

    if (!existing) {
      plan.creates.push({ kind: 'create', entry });
      continue;
    }

    const existingTags = (existing.tags || []).map((tag) => tag.name).filter(Boolean);
    const changed =
      (existing.title || null) !== entry.title
      || (existing.notes || null) !== (entry.notes || null)
      || !equalTagSet(existingTags, entry.tags);

    if (changed) {
      plan.updates.push({ kind: 'update', id: existing.id, entry });
    } else {
      plan.unchanged.push(entry);
    }
  }

  return plan;
}
