import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { spawnSync } from "node:child_process";

const repoRoot = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const artifactsDir = resolve(repoRoot, "release-artifacts");
const stamp = new Date().toISOString().replace(/[:.]/g, "-");
const databaseUrl = process.env.DATABASE_URL?.trim();
const allowLocalSqlite =
  process.env.ALLOW_LOCAL_SQLITE_RELEASE_DRY_RUN === "true";

function fail(message) {
  console.error(`Release candidate check failed: ${message}`);
  process.exit(1);
}

function run(name, command, args, options = {}) {
  const result = spawnSync(command, args, {
    cwd: repoRoot,
    env: process.env,
    encoding: "utf8",
    stdio: options.capture ? "pipe" : "inherit",
  });

  if (result.status !== 0) {
    const detail = options.capture
      ? `\n${result.stderr || result.stdout || ""}`
      : "";
    fail(`${name} exited with status ${result.status ?? "unknown"}${detail}`);
  }

  return result.stdout || "";
}

if (!databaseUrl) {
  fail("DATABASE_URL must be set for a release candidate dry-run.");
}

if (databaseUrl.startsWith("file:") && !allowLocalSqlite) {
  fail(
    "SQLite release dry-runs must opt in with ALLOW_LOCAL_SQLITE_RELEASE_DRY_RUN=true.",
  );
}

mkdirSync(artifactsDir, { recursive: true });

run("production-db-guard", process.execPath, [
  "scripts/verify-production-db.mjs",
]);
run("prisma-validate", "npx", ["prisma", "validate"]);

const migrationStatus = run(
  "prisma-migrate-status",
  "npx",
  ["prisma", "migrate", "status", "--schema", "prisma/schema.prisma"],
  {
    capture: true,
  },
);

const artifactPath = resolve(artifactsDir, `release-candidate-${stamp}.json`);
const packageJson = JSON.parse(
  readFileSync(resolve(repoRoot, "package.json"), "utf8"),
);
writeFileSync(
  artifactPath,
  `${JSON.stringify(
    {
      generatedAt: new Date().toISOString(),
      version: packageJson.version,
      node: process.version,
      databaseProvider: databaseUrl.split(":", 1)[0],
      migrationStatus: migrationStatus.trim().split("\n"),
      requiredManualGates: [
        "Attach successful CI run for lint, typecheck, unit/sync tests, build and e2e matrix.",
        "Attach staging release-smoke output against PETLACALLI_BASE_URL.",
        "Confirm UAT dataset import/export dry-run and rollback owner.",
      ],
    },
    null,
    2,
  )}\n`,
);

console.log(`Release candidate dry-run artifact written: ${artifactPath}`);
