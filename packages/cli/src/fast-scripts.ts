import type { JsonValue, PackageJson } from './fs-utils.js'
import { hasComponentFiles } from './fast-files.js'
import { readPackageJson, readPackageJsonOrNull } from './fs-utils.js'

export const FAST_MODE_SCRIPTS = {
  'lint': 'bun lint --no-script && ast-grep scan',
  'lint:fix': 'bun lint --no-script --fix',
  'format': 'bun fmt --no-script',
  'format:check': 'bun fmt --no-script --check',
} as const

// `bun lint` reads component files only with the rule set of Oxlint, whose own default rules `--allow` turns off, so
// that the rules of bunfig.toml remain. Without `--no-error-on-unmatched-pattern`, a run that finds no file fails.
const COMPONENT_LINT_OPTION = '--flavor=oxlint'
const COMPONENT_LINT = `bun lint --no-script ${COMPONENT_LINT_OPTION} --allow=correctness --import-plugin --node-plugin`
const COMPONENT_FILES = '--no-error-on-unmatched-pattern "**/*.{vue,svelte,astro}"'

export const COMPONENT_SCRIPTS = {
  ...FAST_MODE_SCRIPTS,
  'lint': `bun lint --no-script --no-error-on-unmatched-pattern && ${COMPONENT_LINT} ${COMPONENT_FILES} && ast-grep scan`,
  'lint:fix': `bun lint --no-script --fix --no-error-on-unmatched-pattern && ${COMPONENT_LINT} --fix ${COMPONENT_FILES}`,
} as const

/** The scripts of the mode for the files the project has now. */
export function fastModeScripts(cwd: string): Record<keyof typeof FAST_MODE_SCRIPTS, string> {
  return hasComponentFiles(cwd) ? COMPONENT_SCRIPTS : FAST_MODE_SCRIPTS
}

function scriptsOf({ scripts }: PackageJson): { [key: string]: JsonValue } {
  return typeof scripts === 'object' && scripts !== null && !Array.isArray(scripts) ? { ...scripts } : {}
}

export function readScripts(cwd: string): { [key: string]: JsonValue } {
  return scriptsOf(readPackageJson(cwd))
}

/** Whether a lint script of the project checks component files, whichever files the project has. */
export function checksComponentScripts(cwd: string, name: 'lint' | 'lint:fix' = 'lint'): boolean {
  const script = scriptsOf(readPackageJsonOrNull(cwd) ?? {})[name]
  return typeof script === 'string' && script.includes(COMPONENT_LINT_OPTION)
}
