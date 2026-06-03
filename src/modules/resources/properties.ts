import type { ResourceKind, ResourceProperties } from '@/types';

type PropertyField = {
  key: string;
  label: string;
  placeholder?: string;
};

const PROPERTY_FIELDS: Partial<Record<ResourceKind, PropertyField[]>> = {
  video: [
    { key: 'provider', label: 'Proveedor', placeholder: 'youtube, vimeo, twitch' },
    { key: 'videoId', label: 'Video ID', placeholder: 'ID del video' },
    { key: 'channel', label: 'Canal', placeholder: 'Canal o creador' },
  ],
  repo: [
    { key: 'provider', label: 'Proveedor', placeholder: 'github, gitlab, bitbucket' },
    { key: 'owner', label: 'Owner', placeholder: 'Organización o usuario' },
    { key: 'repo', label: 'Repo', placeholder: 'Nombre del repositorio' },
    { key: 'branch', label: 'Branch', placeholder: 'main, master, develop' },
  ],
  document: [
    { key: 'fileName', label: 'Archivo', placeholder: 'manual.pdf' },
    { key: 'fileType', label: 'Formato', placeholder: 'pdf, docx, xlsx' },
    { key: 'source', label: 'Fuente', placeholder: 'Drive, S3, local, etc.' },
  ],
  tool: [
    { key: 'platform', label: 'Plataforma', placeholder: 'web, desktop, mobile' },
    { key: 'pricing', label: 'Precio', placeholder: 'free, freemium, paid' },
    { key: 'status', label: 'Estado', placeholder: 'evaluando, activo, descartado' },
  ],
  secret: [
    { key: 'secretKind', label: 'Tipo secreto', placeholder: 'ssh, pat, api_key, token' },
    { key: 'owner', label: 'Owner', placeholder: 'Equipo, persona o sistema' },
    { key: 'environment', label: 'Entorno', placeholder: 'local, staging, prod' },
  ],
  dataset: [
    { key: 'source', label: 'Fuente', placeholder: 'kaggle, drive, api, etc.' },
    { key: 'license', label: 'Licencia', placeholder: 'CC-BY, MIT, propietaria' },
    { key: 'refresh', label: 'Actualización', placeholder: 'diaria, semanal, manual' },
  ],
  person: [
    { key: 'organization', label: 'Organización', placeholder: 'Empresa o equipo' },
    { key: 'role', label: 'Rol', placeholder: 'CTO, PM, dev, etc.' },
    { key: 'contact', label: 'Contacto', placeholder: 'email, x, github...' },
  ],
};

function toPropertyRecord(input: unknown): ResourceProperties | null {
  if (!input || typeof input !== 'object' || Array.isArray(input)) {
    return null;
  }

  const entries = Object.entries(input)
    .map(([key, value]) => [key, typeof value === 'string' ? value.trim() : String(value ?? '').trim()] as const)
    .filter(([, value]) => value.length > 0);

  if (entries.length === 0) {
    return null;
  }

  return Object.fromEntries(entries);
}

export function parseResourceProperties(raw: string | null | undefined): ResourceProperties | null {
  if (!raw) return null;

  try {
    return toPropertyRecord(JSON.parse(raw));
  } catch {
    return null;
  }
}

export function serializeResourceProperties(properties: ResourceProperties | null | undefined): string | null {
  const normalized = toPropertyRecord(properties);
  return normalized ? JSON.stringify(normalized) : null;
}

export function getResourcePropertyFields(kind: ResourceKind | string | null | undefined): PropertyField[] {
  return PROPERTY_FIELDS[kind as ResourceKind] || [];
}

function inferSecretKind(text: string) {
  if (/ssh-(rsa|ed25519|dss|ecdsa)/i.test(text)) return 'ssh';
  if (/github_pat_|ghp_|gho_|ghu_|ghs_|ghr_/i.test(text)) return 'pat';
  if (/xox[pbars]-/i.test(text)) return 'token';
  if (/^(sk-|rk_|pk_)/i.test(text) || /api[\s_-]?key/i.test(text)) return 'api_key';
  if (/pass(word|phrase)?/i.test(text)) return 'password';
  return 'other';
}

export function inferResourceProperties(
  kind: ResourceKind | string | null | undefined,
  url: string,
  title?: string | null,
  description?: string | null
): ResourceProperties | null {
  const normalizedKind = (kind || 'link') as ResourceKind;
  const text = `${title || ''} ${description || ''} ${url}`.trim();

  try {
    const parsed = new URL(url);
    const hostname = parsed.hostname.replace(/^www\./, '').toLowerCase();
    const pathSegments = parsed.pathname.split('/').filter(Boolean);

    if (normalizedKind === 'video') {
      if (hostname.includes('youtube.com')) {
        return {
          provider: 'youtube',
          videoId: parsed.searchParams.get('v') || '',
          channel: pathSegments[0] || '',
        };
      }

      if (hostname.includes('youtu.be')) {
        return {
          provider: 'youtube',
          videoId: pathSegments[0] || '',
        };
      }

      if (hostname.includes('vimeo.com')) {
        return {
          provider: 'vimeo',
          videoId: pathSegments[0] || '',
        };
      }

      if (hostname.includes('twitch.tv')) {
        return { provider: 'twitch' };
      }
    }

    if (normalizedKind === 'repo') {
      return {
        provider: hostname.includes('gitlab') ? 'gitlab' : hostname.includes('bitbucket') ? 'bitbucket' : 'github',
        owner: pathSegments[0] || '',
        repo: pathSegments[1] || '',
        branch: pathSegments[3] || 'main',
      };
    }

    if (normalizedKind === 'document') {
      const fileName = pathSegments[pathSegments.length - 1] || '';
      return {
        fileName,
        fileType: fileName.includes('.') ? (fileName.split('.').pop() || '') : '',
        source: hostname,
      };
    }

    if (normalizedKind === 'tool') {
      return {
        platform: hostname,
        status: 'active',
      };
    }

    if (normalizedKind === 'secret') {
      return {
        secretKind: inferSecretKind(text),
        owner: title?.trim() || '',
        environment: /prod|production/i.test(text)
          ? 'prod'
          : /stage|staging/i.test(text)
            ? 'staging'
            : /dev|local/i.test(text)
              ? 'local'
              : '',
      };
    }

    if (normalizedKind === 'dataset') {
      return {
        source: hostname,
        license: '',
        refresh: '',
      };
    }

    if (normalizedKind === 'person') {
      return {
        organization: hostname,
        role: title?.trim() || '',
        contact: '',
      };
    }
  } catch {
    // Ignore and fall through to empty inference.
  }

  return null;
}

export function getResourcePropertySummary(
  kind: ResourceKind | string | null | undefined,
  properties: ResourceProperties | null | undefined
) {
  const fields = getResourcePropertyFields(kind);
  const normalized = toPropertyRecord(properties);
  if (!normalized) return [];

  return fields
    .map((field) => {
      const value = normalized[field.key];
      return value ? { label: field.label, value } : null;
    })
    .filter((item): item is { label: string; value: string } => Boolean(item));
}
