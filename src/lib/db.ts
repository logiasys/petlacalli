import fs from 'node:fs'
import path from 'node:path'
import { PrismaClient } from '@prisma/client'

function normalizeDatabaseUrl(databaseUrl: string) {
  if (!databaseUrl.startsWith('file:')) {
    return databaseUrl
  }

  const filePath = databaseUrl.slice('file:'.length)

  if (!filePath || filePath === ':memory:' || path.isAbsolute(filePath)) {
    return databaseUrl
  }

  const resolvedPath = path.resolve(process.cwd(), filePath)
  fs.mkdirSync(path.dirname(resolvedPath), { recursive: true })

  return `file:${resolvedPath}`
}

function ensureDatabaseUrl() {
  if (process.env.DATABASE_URL?.trim()) {
    process.env.DATABASE_URL = normalizeDatabaseUrl(process.env.DATABASE_URL.trim())
    return
  }

  const databaseDir = path.join(process.cwd(), 'db')
  const databaseFile = path.join(databaseDir, 'custom.db')

  fs.mkdirSync(databaseDir, { recursive: true })

  process.env.DATABASE_URL = normalizeDatabaseUrl(`file:${databaseFile}`)
}

ensureDatabaseUrl()

const globalForPrisma = globalThis as unknown as {
  prisma: PrismaClient | undefined
}

export const db =
  globalForPrisma.prisma ??
  new PrismaClient({
    log: ['query'],
  })

if (process.env.NODE_ENV !== 'production') globalForPrisma.prisma = db

let dbSchemaReadyPromise: Promise<void> | null = null

async function ensureSqliteSchemaCompatibility() {
  const currentUrl = process.env.DATABASE_URL || ''
  if (!currentUrl.startsWith('file:')) {
    return
  }

  const columns = await db.$queryRawUnsafe<Array<{ name: string }>>(
    `PRAGMA table_info("Bookmark")`
  )

  const hasProperties = columns.some((column) => column.name === 'properties')
  if (!hasProperties) {
    await db.$executeRawUnsafe(`ALTER TABLE "Bookmark" ADD COLUMN "properties" TEXT`)
  }
}

export async function ensureDbReady() {
  if (!dbSchemaReadyPromise) {
    dbSchemaReadyPromise = ensureSqliteSchemaCompatibility().catch((error) => {
      console.error('Database compatibility check failed:', error)
      throw error
    })
  }

  await dbSchemaReadyPromise
}
