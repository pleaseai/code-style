import type { JsonValue, PackageJson } from './fs-utils.js'
import { join, relative, sep } from 'node:path'
import { BUN_LINT_PACKAGE } from './bunfig.js'
import { findInstalled, readPackageJson, readPackageJsonOrNull } from './fs-utils.js'

const AST_GREP_PACKAGE = 'node_modules/@pleaseai/ast-grep-config'

// `bun lint` reads component files only with the rule set of Oxlint, whose own default rules `--allow` turns off, so
// that the rules of bunfig.toml remain. Without `--no-error-on-unmatched-pattern`, a run that finds no file fails.
const COMPONENT_LINT_OPTION = '--flavor=oxlint'
const COMPONENT_LINT = `bun lint --no-script ${COMPONENT_LINT_OPTION} --allow=correctness --import-plugin --node-plugin`
const COMPONENT_FILES = '--no-error-on-unmatched-pattern "**/*.{vue,svelte,astro}"'

/** A command in the `lint` script for files that are not code, and the config in it by which `doctor` finds it. */
interface DataCheck {
  files: string
  config: string
  command: string
}

/** The checks of the JSON, Markdown, and YAML files, with the paths of the installed packages as seen from the project. */
function dataChecks(cwd: string): DataCheck[] {
  // The files of one copy of each package, the nearest one.
  const path = (name: string, file: string): string => relative(cwd, join(findInstalled(cwd, name), file)).split(sep).join('/')
  return [
    {
      files: 'JSON, Markdown',
      config: 'data.config.mjs',
      // An empty bunfig.toml, because Bun 1.5.0 cannot use the `[lint]` settings of the project and `--config` together.
      command: `bun -c=${path(BUN_LINT_PACKAGE, 'data.toml')} lint --no-script --flavor eslint --config ${path(BUN_LINT_PACKAGE, 'data.config.mjs')} --no-error-on-unmatched-pattern "**/*.{json,jsonc,json5,md}"`,
    },
    // `--no-ignore hidden` includes directories such as `.github`.
    { files: 'YAML', config: 'yaml.sgconfig.yml', command: `ast-grep scan -c ${path(AST_GREP_PACKAGE, 'yaml.sgconfig.yml')} --no-ignore hidden` },
  ]
}

/** The scripts of the mode for a project with or without component files. */
export function fastModeScripts(cwd: string, hasComponents: boolean) {
  const [data, yaml] = dataChecks(cwd).map(({ command }) => command)
  const components = hasComponents ? [`${COMPONENT_LINT} ${COMPONENT_FILES}`] : []
  const componentFixes = hasComponents ? [`${COMPONENT_LINT} --fix ${COMPONENT_FILES}`] : []
  return {
    // A project without JS and TS files still passes `lint:fix` and runs the other checks of `lint`.
    'lint': ['bun lint --no-script --no-error-on-unmatched-pattern', ...components, data, 'ast-grep scan', yaml].join(' && '),
    'lint:fix': ['bun lint --no-script --fix --no-error-on-unmatched-pattern', ...componentFixes].join(' && '),
    'format': 'bun fmt --no-script',
    'format:check': 'bun fmt --no-script --check',
  }
}

function scriptsOf({ scripts }: PackageJson): { [key: string]: JsonValue } {
  return typeof scripts === 'object' && scripts !== null && !Array.isArray(scripts) ? { ...scripts } : {}
}

export function readScripts(cwd: string): { [key: string]: JsonValue } {
  return scriptsOf(readPackageJson(cwd))
}

/** `pkg` with these scripts. New ones go before the dependencies, where `bun fmt` puts them. */
export function withScripts(pkg: PackageJson, scripts: { [key: string]: JsonValue }): PackageJson {
  const entries = Object.entries(pkg)
  const next = entries.findIndex(([key]) => /dependencies$/i.test(key))
  if ('scripts' in pkg || next === -1) {
    return { ...pkg, scripts }
  }
  return Object.fromEntries([...entries.slice(0, next), ['scripts', scripts], ...entries.slice(next)])
}

/** Whether a lint script of the project checks component files, whichever files the project has. */
export function checksComponentScripts(cwd: string, name: 'lint' | 'lint:fix' = 'lint'): boolean {
  const script = scriptsOf(readPackageJsonOrNull(cwd) ?? {})[name]
  return typeof script === 'string' && script.includes(COMPONENT_LINT_OPTION)
}

/** The checks of files that are not code which the `lint` script of the project does not run. */
export function missingDataChecks(cwd: string): DataCheck[] {
  const { lint } = scriptsOf(readPackageJsonOrNull(cwd) ?? {})
  return dataChecks(cwd).filter(({ config }) => typeof lint !== 'string' || !lint.includes(config))
}
