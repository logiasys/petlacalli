import { readdirSync, readFileSync, statSync } from 'node:fs';
import { dirname, join, relative, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const repoRoot = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const apiRoot = resolve(repoRoot, 'src/app/api');
const catalogPath = resolve(repoRoot, 'src/lib/mcp-tools.ts');
const catalogSource = readFileSync(catalogPath, 'utf8');
const mcpRouteSource = readFileSync(resolve(repoRoot, 'src/app/api/mcp/route.ts'), 'utf8');

function walkRoutes(dir) {
  const entries = readdirSync(dir).flatMap((entry) => {
    const fullPath = join(dir, entry);
    if (statSync(fullPath).isDirectory()) return walkRoutes(fullPath);
    return fullPath.endsWith('/route.ts') ? [fullPath] : [];
  });
  return entries;
}

function routePath(filePath) {
  const routeDir = dirname(filePath);
  const rel = relative(resolve(repoRoot, 'src/app'), routeDir).replaceAll('\\\\', '/');
  return `/${rel}`;
}

const apiRoutes = walkRoutes(apiRoot).map(routePath).sort();
const missingRoutes = apiRoutes.filter((route) => !catalogSource.includes(`path: '${route}'`));
const requiredTools = [
  'petlacalli.list_app_functions',
  'petlacalli.describe_app_function',
  'petlacalli.explain_available_actions',
];
const missingTools = requiredTools.filter((tool) => !mcpRouteSource.includes(tool));

if (missingRoutes.length || missingTools.length) {
  if (missingRoutes.length) {
    console.error(`MCP catalog is missing API routes: ${missingRoutes.join(', ')}`);
  }
  if (missingTools.length) {
    console.error(`MCP catalog is missing tools: ${missingTools.join(', ')}`);
  }
  process.exit(1);
}

console.log(`MCP catalog covers ${apiRoutes.length} API routes and ${requiredTools.length} MCP tools.`);
