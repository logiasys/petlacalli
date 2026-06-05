export type McpAppFunction = {
  name: string;
  title: string;
  description: string;
  surface: 'api' | 'ui' | 'extension' | 'pwa' | 'release';
  methods?: string[];
  path?: string;
  requiresAuth: boolean;
  productionGate?: string;
};

export const PETLACALLI_APP_FUNCTIONS: McpAppFunction[] = [
  {
    name: 'auth.session',
    title: 'Resolve current session',
    description: 'Returns sanitized authentication state and runtime login configuration.',
    surface: 'api',
    methods: ['GET'],
    path: '/api/auth/session',
    requiresAuth: false,
  },
  {
    name: 'auth.login',
    title: 'Login with email and access code',
    description: 'Creates a revocable session for an allowlisted or self-provisioned user.',
    surface: 'api',
    methods: ['POST'],
    path: '/api/auth/login',
    requiresAuth: false,
    productionGate: 'AUTH_SESSION_SECRET and access-code hash/allowlist configured for production.',
  },
  {
    name: 'auth.logout',
    title: 'Logout and invalidate sessions',
    description: 'Clears the current session cookie and invalidates active sessions for the user.',
    surface: 'api',
    methods: ['POST'],
    path: '/api/auth/logout',
    requiresAuth: true,
  },
  {
    name: 'resources.crud',
    title: 'Resource CRUD',
    description: 'List, create, update and delete resources/bookmarks scoped to the authenticated user.',
    surface: 'api',
    methods: ['GET', 'POST', 'PUT', 'DELETE'],
    path: '/api/bookmarks',
    requiresAuth: true,
  },
  {
    name: 'resources.batch',
    title: 'Batch resource operations',
    description: 'Batch update resources for bulk organization and cleanup workflows.',
    surface: 'api',
    methods: ['POST'],
    path: '/api/bookmarks/batch',
    requiresAuth: true,
  },
  {
    name: 'resources.capture',
    title: 'Capture resource',
    description: 'Capture a URL from quick-add, sidepanel, extension, share target or floating UI.',
    surface: 'api',
    methods: ['POST'],
    path: '/api/capture',
    requiresAuth: true,
  },
  {
    name: 'resources.metadata',
    title: 'Fetch metadata',
    description: 'Fetch title, description, image and inferred resource type for a URL.',
    surface: 'api',
    methods: ['GET'],
    path: '/api/metadata',
    requiresAuth: false,
  },
  {
    name: 'resources.share',
    title: 'Share resource payload',
    description: 'Receive shared payloads from browser/PWA share targets and normalize them as resources.',
    surface: 'api',
    methods: ['POST'],
    path: '/api/bookmarks/share',
    requiresAuth: true,
  },
  {
    name: 'resources.import',
    title: 'Import resources',
    description: 'Import browser exports or structured files into user-scoped resources and collections.',
    surface: 'api',
    methods: ['POST'],
    path: '/api/import',
    requiresAuth: true,
  },
  {
    name: 'resources.linkCheck',
    title: 'Check resource links',
    description: 'Check HTTP status for selected resources and store last-checked telemetry.',
    surface: 'api',
    methods: ['POST'],
    path: '/api/bookmarks/check-links',
    requiresAuth: true,
  },
  {
    name: 'resources.automation',
    title: 'Automation suggestions',
    description: 'Suggest organization metadata such as tags, collection placement and read-later state.',
    surface: 'api',
    methods: ['POST'],
    path: '/api/bookmarks/automation',
    requiresAuth: true,
  },
  {
    name: 'collections.crud',
    title: 'Collections CRUD',
    description: 'Manage hierarchical collections scoped to the authenticated user.',
    surface: 'api',
    methods: ['GET', 'POST', 'PUT', 'DELETE'],
    path: '/api/collections',
    requiresAuth: true,
  },
  {
    name: 'tags.list',
    title: 'Tags list',
    description: 'List tags for the authenticated workspace/user.',
    surface: 'api',
    methods: ['GET'],
    path: '/api/tags',
    requiresAuth: true,
  },
  {
    name: 'highlights.crud',
    title: 'Highlights CRUD',
    description: 'Create and manage highlights tied to resources.',
    surface: 'api',
    methods: ['GET', 'POST', 'PUT', 'DELETE'],
    path: '/api/highlights',
    requiresAuth: true,
  },
  {
    name: 'spaces.crud',
    title: 'Spaces and canvas CRUD',
    description: 'Manage spaces/canvas metadata and graph layouts.',
    surface: 'api',
    methods: ['GET', 'POST', 'PUT', 'DELETE'],
    path: '/api/spaces',
    requiresAuth: true,
  },
  {
    name: 'spaceItems.crud',
    title: 'Space items CRUD',
    description: 'Attach resources, notes and sketches to canvas spaces.',
    surface: 'api',
    methods: ['GET', 'POST', 'PUT', 'DELETE'],
    path: '/api/space-items',
    requiresAuth: true,
  },
  {
    name: 'sync.pull',
    title: 'Pull local-first snapshot',
    description: 'Pull resources, collections, tags, spaces and settings changed since a cursor.',
    surface: 'api',
    methods: ['GET'],
    path: '/api/sync/pull',
    requiresAuth: true,
  },
  {
    name: 'sync.push',
    title: 'Push local-first operations',
    description: 'Push queued local operations with conflict-aware sync envelopes.',
    surface: 'api',
    methods: ['POST'],
    path: '/api/sync/push',
    requiresAuth: true,
  },
  {
    name: 'sync.backup',
    title: 'Backup and restore dry-run',
    description: 'Export backup payloads and validate restore plans without destructive writes by default.',
    surface: 'api',
    methods: ['GET', 'POST'],
    path: '/api/sync/backup',
    requiresAuth: true,
    productionGate: 'Restore remains dry-run unless an operator explicitly promotes a reviewed plan.',
  },
  {
    name: 'exports.download',
    title: 'Export user data',
    description: 'Export resources and metadata scoped to the active user.',
    surface: 'api',
    methods: ['GET'],
    path: '/api/export',
    requiresAuth: true,
  },
  {
    name: 'telemetry.sync',
    title: 'Sync telemetry ingest',
    description: 'Record queue, retry, conflict and device sync states without sensitive payloads.',
    surface: 'api',
    methods: ['POST'],
    path: '/api/telemetry/sync',
    requiresAuth: true,
  },
  {
    name: 'telemetry.performance',
    title: 'Performance telemetry ingest',
    description: 'Record client-side performance marks and soft budgets for release monitoring.',
    surface: 'api',
    methods: ['POST'],
    path: '/api/telemetry/performance',
    requiresAuth: true,
  },
  {
    name: 'ops.apiRoot',
    title: 'API root',
    description: 'Public API root used for basic route discovery and sanity checks.',
    surface: 'api',
    methods: ['GET'],
    path: '/api',
    requiresAuth: false,
  },
  {
    name: 'ops.seed',
    title: 'Development seed route',
    description: 'Seed demo data in allowed non-production contexts under the authenticated user.',
    surface: 'api',
    methods: ['GET'],
    path: '/api/seed',
    requiresAuth: true,
    productionGate: 'Disabled in production unless ALLOW_SEED_ROUTE=true for a controlled operation.',
  },
  {
    name: 'ops.mcpCatalog',
    title: 'MCP function catalog',
    description: 'Expose JSON-RPC MCP tools that list and describe Petlacalli app functions.',
    surface: 'api',
    methods: ['GET', 'POST'],
    path: '/api/mcp',
    requiresAuth: false,
  },
  {
    name: 'ops.health',
    title: 'Health check',
    description: 'Report service and database health for staging and production smoke checks.',
    surface: 'api',
    methods: ['GET'],
    path: '/api/health',
    requiresAuth: false,
  },
  {
    name: 'ui.dashboard',
    title: 'Main dashboard',
    description: 'Primary responsive product UI with list, grid, compact, board and dashboard views.',
    surface: 'ui',
    path: '/',
    requiresAuth: true,
  },
  {
    name: 'ui.quickAdd',
    title: 'Quick add',
    description: 'Small capture surface optimized for PWA share target and sidepanel capture.',
    surface: 'ui',
    path: '/quick-add',
    requiresAuth: true,
  },
  {
    name: 'ui.floating',
    title: 'Floating capture',
    description: 'Floating workflow for capture, move, tagging, archiving and secret mode.',
    surface: 'ui',
    path: '/floating',
    requiresAuth: true,
  },
  {
    name: 'ui.sidepanel',
    title: 'Browser sidepanel',
    description: 'Compact browser panel entrypoint for fast capture and organization flows.',
    surface: 'ui',
    path: '/sidepanel',
    requiresAuth: true,
  },
  {
    name: 'extension.companion',
    title: 'Browser extension companion',
    description: 'Extension popup, sidepanel and capture page for browser-native workflows.',
    surface: 'extension',
    path: '/extension',
    requiresAuth: true,
  },
  {
    name: 'pwa.offline',
    title: 'PWA offline shell',
    description: 'Installable manifest, service worker cache policy and offline fallback shell.',
    surface: 'pwa',
    path: '/offline.html',
    requiresAuth: false,
  },
  {
    name: 'release.rcDryRun',
    title: 'Release candidate dry-run',
    description: 'Validate DB guardrails, Prisma schema/migrations and write release evidence artifacts.',
    surface: 'release',
    path: 'npm run release:rc:dry-run',
    requiresAuth: false,
    productionGate: 'Run against staging or a restored copy before promotion.',
  },
  {
    name: 'release.uatSeed',
    title: 'UAT seed dataset',
    description: 'Seed deterministic UAT resources, collection, tags and canvas space for bug bash.',
    surface: 'release',
    path: 'npm run uat:seed',
    requiresAuth: false,
    productionGate: 'Use only on non-production or explicitly approved staging datasets.',
  },
];

export function listMcpAppFunctions() {
  return PETLACALLI_APP_FUNCTIONS.map((item) => ({ ...item }));
}

export function getMcpAppFunction(name: string) {
  return PETLACALLI_APP_FUNCTIONS.find((item) => item.name === name) || null;
}

export function explainMcpAppActions(format: 'json'): {
  summary: string;
  actions: Record<McpAppFunction['surface'], McpAppFunction[]>;
  usage: Array<{ tool: string; purpose: string; exampleArguments: Record<string, string> }>;
};
export function explainMcpAppActions(format?: 'markdown'): string;
export function explainMcpAppActions(format: 'json' | 'markdown' = 'markdown') {
  const grouped = PETLACALLI_APP_FUNCTIONS.reduce<Record<McpAppFunction['surface'], McpAppFunction[]>>(
    (acc, item) => {
      acc[item.surface].push(item);
      return acc;
    },
    { api: [], ui: [], extension: [], pwa: [], release: [] }
  );

  if (format === 'json') {
    return {
      summary:
        'Petlacalli MCP exposes read-only discovery tools. It lists app capabilities and explains how to reach each API/UI/release surface without executing destructive actions.',
      actions: grouped,
      usage: [
        {
          tool: 'petlacalli.list_app_functions',
          purpose: 'Return the full catalog or filter by surface.',
          exampleArguments: { surface: 'api' },
        },
        {
          tool: 'petlacalli.describe_app_function',
          purpose: 'Return one function by stable name.',
          exampleArguments: { name: 'resources.crud' },
        },
        {
          tool: 'petlacalli.explain_available_actions',
          purpose: 'Return this human-readable guide for operators and external automation.',
          exampleArguments: { format: 'markdown' },
        },
      ],
    };
  }

  const sections = Object.entries(grouped).map(([surface, items]) => {
    const rows = items.map((item) => {
      const methods = item.methods?.length ? ` [${item.methods.join(', ')}]` : '';
      const path = item.path ? ` — ${item.path}` : '';
      const auth = item.requiresAuth ? 'auth required' : 'public/no session';
      const gate = item.productionGate ? ` Gate: ${item.productionGate}` : '';
      return `- ${item.name}${methods}${path}: ${item.title}. ${item.description} (${auth}).${gate}`;
    });
    return `## ${surface.toUpperCase()}\n${rows.join('\n')}`;
  });

  return [
    '# Petlacalli MCP available actions',
    'This catalog is read-only: MCP tools explain capabilities, routes and release gates; they do not mutate user data.',
    'Use `petlacalli.list_app_functions` for machine-readable discovery, `petlacalli.describe_app_function` for one stable function, and `petlacalli.explain_available_actions` for this operator guide.',
    ...sections,
  ].join('\n\n');
}
