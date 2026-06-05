const baseUrl = (
  process.env.PETLACALLI_BASE_URL ||
  process.env.PLAYWRIGHT_BASE_URL ||
  'http://127.0.0.1:3001'
).replace(/\/$/, '');

const checks = [
  {
    name: 'health',
    path: '/api/health',
    validate: async (response) => {
      const body = await response.json();
      if (body.status !== 'ok') throw new Error(`health returned ${body.status || 'unknown'}`);
    },
  },
  {
    name: 'auth-session-public-shape',
    path: '/api/auth/session',
    validate: async (response) => {
      const body = await response.json();
      if (body.success !== true || !body.data || typeof body.data.authenticated !== 'boolean') {
        throw new Error('auth session payload shape is invalid');
      }
    },
  },

  {
    name: 'mcp-function-catalog',
    path: '/api/mcp',
    validate: async (response) => {
      const body = await response.json();
      if (
        body.success !== true ||
        !body.data ||
        !Array.isArray(body.data.functions)
      ) {
        throw new Error('MCP function catalog payload shape is invalid');
      }
      const names = body.data.functions.map((item) => item.name);
      for (const required of ['resources.crud', 'sync.push', 'release.rcDryRun']) {
        if (!names.includes(required)) throw new Error(`MCP catalog missing ${required}`);
      }
      const tools = body.data.tools?.map((item) => item.name) || [];
      if (!tools.includes('petlacalli.explain_available_actions')) {
        throw new Error('MCP tools missing petlacalli.explain_available_actions');
      }
      if (typeof body.data.actionsGuide !== 'string' || !body.data.actionsGuide.includes('available actions')) {
        throw new Error('MCP actions guide is missing or invalid');
      }
    },
  },
  {
    name: 'security-headers',
    path: '/',
    validate: async (response) => {
      const requiredHeaders = [
        'content-security-policy',
        'x-content-type-options',
        'referrer-policy',
        'permissions-policy',
      ];
      const missing = requiredHeaders.filter((header) => !response.headers.get(header));
      if (missing.length) throw new Error(`missing security headers: ${missing.join(', ')}`);
    },
  },
];

async function runCheck(check) {
  const response = await fetch(`${baseUrl}${check.path}`, { redirect: 'manual' });
  if (response.status < 200 || response.status >= 400) {
    throw new Error(`${check.name} failed HTTP ${response.status}`);
  }
  await check.validate(response);
  console.log(`release smoke ok: ${check.name}`);
}

for (const check of checks) {
  await runCheck(check);
}

console.log(`release smoke passed for ${baseUrl}`);
