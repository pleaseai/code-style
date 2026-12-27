import type { Linter } from 'eslint'
import type { BuiltinRules } from './generate'
import { readFileSync } from 'node:fs'
import { pleaseai } from '../../eslint-config/src/index'

/** Sample paths for the JS and TS rules of the ESLint config; they do not have to exist. */
export const CODE_PATHS = ['src/a.ts', 'src/a.tsx', 'src/a.js', 'src/a.jsx', 'src/a.d.ts', 'src/a.cjs', 'test/a.test.ts', 'scripts/a.ts', 'bin/a.ts', 'cli/a.js', 'vite.config.ts', 'eslint.config.ts']

export async function loadEslintConfigs(options: { strict?: boolean } = {}): Promise<Linter.Config[]> {
  const composer = pleaseai({ canonicalPluginNames: true, typescript: true, vue: false, gitignore: false, isInEditor: false, ...options })
  return await composer.toConfigs() as Linter.Config[]
}

export function loadBuiltinRules(): BuiltinRules {
  return JSON.parse(readFileSync(new URL('../builtin-rules.json', import.meta.url), 'utf-8')) as BuiltinRules
}
