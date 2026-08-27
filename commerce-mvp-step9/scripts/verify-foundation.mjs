import { readFile } from 'node:fs/promises'

const requiredFiles = [
  'CLAUDE.md',
  'docs/06-api/openapi.yaml',
  'supabase/migrations/20260826000100_foundation.sql',
  'supabase/tests/database/001_foundation.test.sql',
  'worker/index.ts',
  'src/main.tsx',
]

for (const file of requiredFiles) {
  await readFile(new URL(`../${file}`, import.meta.url), 'utf8')
}

console.log(`Foundation references OK (${requiredFiles.length} required files).`)
