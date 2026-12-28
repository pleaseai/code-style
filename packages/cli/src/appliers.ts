import type { Language } from './languages.js'
import type { Tool, ToolApplyResult, ToolContext, ToolId } from './tools.js'
import { copyFileSync, existsSync, readdirSync, writeFileSync } from 'node:fs'
import { resolve as joinPath, relative, sep } from 'node:path'
import { confirm, isCancel, log } from '@clack/prompts'
import {
  BUN_LINT_PACKAGE,
  BUNFIG_MARKERS,
  BUNFIG_NOTE,
  definesTable,
  outsideBunfigBlock,
  readBunfig,
  readBunLintFile,
  usesFastMode,
  usesPluginRules,
} from './bunfig.js'
import { checksComponentScripts } from './fast-scripts.js'
import {
  buildMarkerBlock,
  isPackageInstalled,
  readFileOrNull,
  readPackageJson,
  sameExceptWhitespace,
  selfAndAncestors,
  upsertBlockKeepingEol,
  upsertMarkerBlock,
  writePackageJson,
} from './fs-utils.js'
import { guidePath, syncGuides } from './guides.js'
import { t } from './i18n.js'
import { detectLanguages, languagesFromAgentsBlock } from './languages.js'

export async function confirmOverwrite(file: string, auto: boolean): Promise<boolean> {
  if (auto) {
    return true
  }
  const answer = await confirm({
    message: t('overwritePrompt')(file),
    initialValue: false,
  })
  if (isCancel(answer)) {
    return false
  }
  return answer === true
}

const ESLINT_CONFIG_TEMPLATE = `import pleaseai from '@pleaseai/eslint-config'

export default pleaseai()
`

async function applyEslintConfig(ctx: ToolContext): Promise<ToolApplyResult> {
  const result: ToolApplyResult = { created: [], updated: [], skipped: [] }
  const target = joinPath(ctx.cwd, 'eslint.config.mjs')
  const label = 'eslint.config.mjs'

  if (existsSync(target)) {
    const ok = await confirmOverwrite(label, ctx.autoAccept)
    if (!ok) {
      result.skipped.push(label)
      return result
    }
    writeFileSync(target, ESLINT_CONFIG_TEMPLATE)
    result.updated.push(label)
    return result
  }

  writeFileSync(target, ESLINT_CONFIG_TEMPLATE)
  result.created.push(label)
  return result
}

async function applyPrettierConfig(ctx: ToolContext): Promise<ToolApplyResult> {
  const result: ToolApplyResult = { created: [], updated: [], skipped: [] }
  const pkg = readPackageJson(ctx.cwd)
  const label = 'package.json#prettier'

  if (pkg.prettier === '@pleaseai/prettier-config') {
    return result
  }

  if (pkg.prettier !== null && pkg.prettier !== undefined) {
    const ok = await confirmOverwrite(label, ctx.autoAccept)
    if (!ok) {
      result.skipped.push(label)
      return result
    }
  }

  pkg.prettier = '@pleaseai/prettier-config'
  writePackageJson(pkg, ctx.cwd)
  result.updated.push(label)
  return result
}

/**
 * Yarn Plug'n'Play installs packages as zip archives without `node_modules`, so a package file read from
 * `node_modules` does not exist. A workspace package's `.pnp.cjs` lives at the workspace root, so the enclosing
 * directories are searched too; an `installed` path that exists means this project is not under Plug'n'Play,
 * whatever an ancestor holds.
 */
export function usesPlugNPlay(cwd: string, installed: string): boolean {
  if (existsSync(joinPath(cwd, installed))) {
    return false
  }
  return selfAndAncestors(cwd).some(dir => existsSync(joinPath(dir, '.pnp.cjs')) || existsSync(joinPath(dir, '.pnp.js')))
}

/**
 * The path of `installed` in the project, or in the nearest directory above it that has it, for a `node_modules`
 * hoisted to a workspace root. Without any copy, and under Plug'n'Play, it is the path in the project.
 */
function findInstalled(cwd: string, installed: string): string {
  const local = joinPath(cwd, installed)
  if (usesPlugNPlay(cwd, installed)) {
    return local
  }
  return selfAndAncestors(cwd).map(dir => joinPath(dir, installed)).find(path => existsSync(path)) ?? local
}

const EDITORCONFIG_SOURCE = 'node_modules/@pleaseai/editorconfig/.editorconfig'

async function applyEditorConfig(ctx: ToolContext): Promise<ToolApplyResult> {
  const result: ToolApplyResult = { created: [], updated: [], skipped: [] }
  const target = joinPath(ctx.cwd, '.editorconfig')
  const source = findInstalled(ctx.cwd, EDITORCONFIG_SOURCE)
  const label = '.editorconfig'

  if (!existsSync(source)) {
    // Not installed (e.g. the install step failed), or installed by Plug'n'Play without a node_modules copy.
    if (!existsSync(target) && usesPlugNPlay(ctx.cwd, EDITORCONFIG_SOURCE)) {
      log.warn(t('editorconfigPlugNPlay'))
    }
    result.skipped.push(label)
    return result
  }

  if (existsSync(target)) {
    const ok = await confirmOverwrite(label, ctx.autoAccept)
    if (!ok) {
      result.skipped.push(label)
      return result
    }
    copyFileSync(source, target)
    result.updated.push(label)
    return result
  }

  copyFileSync(source, target)
  result.created.push(label)
  return result
}

const AGENTS_INTRO = `# Passion Factory Code Style

These rules are managed by \`@pleaseai/code-style\`. Run \`pleaseai-code-style update\`
to refresh this block. Do not edit between the marker comments: your changes
will be overwritten.

`

const AGENTS_ESLINT = `- Formatter: \`@pleaseai/eslint-config\` (wraps \`@antfu/eslint-config\`)
`

const AGENTS_FAST_MODE = `- Linters: \`bun lint\` and \`ast-grep scan\`; formatter: \`bun fmt\` (Bun 1.5.0 or later). They replace ESLint and
  Prettier here, so where the TypeScript guide names an ESLint config or command, use these instead
`

const AGENTS_PLUGIN_RULES = `- \`bun lint\` also runs rules of ESLint plugins; in a disable comment, use the rule name it prints
`

const AGENTS_COMPONENTS = `- The \`lint\` script also checks the scripts of Vue, Svelte, and Astro files, but not their templates or styles; plain
  \`bun lint\` skips these files
`

const AGENTS_TYPESCRIPT = `- No semicolons, single quotes, 2-space indent, trailing commas, LF line endings
- ESM only: never emit \`require\`/\`module.exports\`
- TypeScript: \`strict: true\`, prefer \`type\` over \`interface\`, no implicit \`any\`
- Prefer named exports, early returns, \`async\`/\`await\`, optional chaining
- Tests live under the package's \`test/\` (or \`tests/\`) root, mirroring the source path
  (\`src/foo/bar.ts\` → \`test/foo/bar.test.ts\`); no \`import.meta.vitest\` in-source tests
`

const AGENTS_GENERAL = `- File size target: ≤ 500 lines
`

const AGENTS_CODE_ORGANIZATION = `- Code organization (named exports, file names, error files, test paths, shared helpers):
  \`node_modules/@pleaseai/ast-grep-config/README.md\`; check with \`ast-grep scan\` and \`please-style check\`
`

/**
 * The code-organization pointer needs the ast-grep tooling: include it when
 * `ast-grep` is among the selected tools or the project already depends on
 * both `@ast-grep/cli` and `@pleaseai/ast-grep-config` (the README it points
 * at). Without selection info (`selectedToolIds` unset) it is kept.
 */
function wantsCodeOrganization(ctx: ToolContext): boolean {
  if (ctx.selectedToolIds === undefined || ctx.selectedToolIds.includes('ast-grep')) {
    return true
  }
  try {
    const pkg = readPackageJson(ctx.cwd)
    return isPackageInstalled(pkg, '@ast-grep/cli') && isPackageInstalled(pkg, '@pleaseai/ast-grep-config')
  }
  catch {
    return false
  }
}

function agentsBody(ctx: ToolContext, languages: Language[], fast: boolean): string {
  const guides = ['general', ...languages].map(id => `\`${guidePath(id)}\``)
  const pointer = guides.length > 1
    ? `${guides.slice(0, -1).join(', ')} and ${guides.at(-1)}`
    : guides[0]
  const plugins = fast && (ctx.plugins ?? usesPluginRules(ctx.cwd)) ? AGENTS_PLUGIN_RULES : ''
  const components = fast && checksComponentScripts(ctx.cwd) ? AGENTS_COMPONENTS : ''
  const linter = fast ? `${AGENTS_FAST_MODE}${components}${plugins}` : AGENTS_ESLINT
  const typescript = languages.includes('typescript') ? `${linter}${AGENTS_TYPESCRIPT}` : components
  return `${AGENTS_INTRO}${typescript}${AGENTS_GENERAL}${wantsCodeOrganization(ctx) ? AGENTS_CODE_ORGANIZATION : ''}- Conventional Commits for all commit messages

For the full rules (what an AI coding assistant needs to know before writing code),
read ${pointer}.`
}

export async function applyAgentsMd(ctx: ToolContext): Promise<ToolApplyResult> {
  const result: ToolApplyResult = { created: [], updated: [], skipped: [] }
  const target = joinPath(ctx.cwd, 'AGENTS.md')
  const label = 'AGENTS.md'
  const existing = readFileOrNull(target)
  const languages = ctx.languages ?? languagesFromAgentsBlock(existing) ?? detectLanguages(ctx.cwd)
  const fast = ctx.fast ?? usesFastMode(ctx.cwd)
  const block = buildMarkerBlock(agentsBody(ctx, languages, fast))
  // `bun fmt` puts an empty line between the start marker and the heading.
  const bodyStart = block.indexOf('\n') + 1
  const spaced = `${block.slice(0, bodyStart)}\n${block.slice(bodyStart)}`
  const next = upsertBlockKeepingEol(existing, fast ? spaced : block)

  const guides = syncGuides(ctx.cwd, languages, fast)
  result.created.push(...guides.created)
  result.updated.push(...guides.updated)

  if (existing === null) {
    writeFileSync(target, next)
    result.created.push(label)
    return result
  }

  // In fast mode `bun fmt` may wrap the block by the project's own `[fmt]`, which the next run has to keep.
  if (existing === next || (fast && sameExceptWhitespace(existing, next))) {
    return result
  }

  writeFileSync(target, next)
  result.updated.push(label)
  return result
}

const AST_GREP_RULES = 'node_modules/@pleaseai/ast-grep-config/rules'

function sgconfigTemplate(ruleDir: string): string {
  return `# ast-grep config, managed by @pleaseai/code-style (ast-grep).
# Run \`ast-grep scan\` for the structural rules and \`please-style check\`
# for file-name and test-path rules. Every rule is a warning.
ruleDirs:
  - ${ruleDir}
`
}

function normalizeRuleDir(entry: string): string {
  return entry.trim().replace(/^(['"])(.*)\1$/, '$2').replace(/^\.\//, '').replace(/\/$/, '')
}

/**
 * Whether the parsed `ruleDirs` of an sgconfig.yml lists the shipped rules.
 * Comments are ignored; a block list and a single-line flow list are read.
 * Anything else (multi-line flow list, odd structure) counts as not listed so
 * the caller falls through to the overwrite confirmation.
 */
function listsAstGrepRules(yaml: string, ruleDir: string): boolean {
  const lines = yaml.split(/\r?\n/).map(l => l.replace(/(^|\s)#.*$/, ''))
  const start = lines.findIndex(l => l.startsWith('ruleDirs:'))
  if (start === -1) {
    return false
  }
  const inline = lines[start]!.slice('ruleDirs:'.length).trim()
  let entries: string[] = []
  if (inline.startsWith('[')) {
    entries = inline.endsWith(']') ? inline.slice(1, -1).split(',') : []
  }
  else if (inline === '') {
    for (const line of lines.slice(start + 1)) {
      const item = /^\s*-\s+(\S.*)$/.exec(line)
      if (item !== null) {
        entries.push(item[1]!)
      }
      else if (line.trim() !== '') {
        break
      }
    }
  }
  return entries.some(e => normalizeRuleDir(e) === ruleDir)
}

export async function applyAstGrep(ctx: ToolContext): Promise<ToolApplyResult> {
  const result: ToolApplyResult = { created: [], updated: [], skipped: [] }
  const target = joinPath(ctx.cwd, 'sgconfig.yml')
  const label = 'sgconfig.yml'
  if (usesPlugNPlay(ctx.cwd, AST_GREP_RULES)) {
    log.warn(t('astGrepPlugNPlay'))
    result.skipped.push(label)
    return result
  }
  const existing = readFileOrNull(target)
  // sgconfig.yml reads a relative rule directory from its own directory, with forward slashes on every platform.
  const ruleDir = relative(ctx.cwd, findInstalled(ctx.cwd, AST_GREP_RULES)).split(sep).join('/')

  if (existing === null) {
    writeFileSync(target, sgconfigTemplate(ruleDir))
    result.created.push(label)
    return result
  }

  if (listsAstGrepRules(existing, ruleDir)) {
    return result
  }

  const ok = await confirmOverwrite(label, ctx.autoAccept)
  if (!ok) {
    result.skipped.push(label)
    return result
  }
  writeFileSync(target, sgconfigTemplate(ruleDir))
  result.updated.push(label)
  return result
}

function hasEslintConfig(ctx: ToolContext): boolean {
  return ctx.selectedToolIds?.includes('eslint-config') === true
    || readdirSync(ctx.cwd).some(file => /^eslint\.config\.\w+$/.test(file))
}

export async function applyBunLintConfig(ctx: ToolContext): Promise<ToolApplyResult> {
  const result: ToolApplyResult = { created: [], updated: [], skipped: [] }
  const target = joinPath(ctx.cwd, 'bunfig.toml')
  const label = 'bunfig.toml'
  const lintToml = readBunLintFile(ctx.cwd, 'lint.toml')

  if (lintToml === null) {
    if (usesPlugNPlay(ctx.cwd, `${BUN_LINT_PACKAGE}/lint.toml`)) {
      log.warn(t('bunLintPlugNPlay'))
    }
    result.skipped.push(label)
    return result
  }

  const existing = readBunfig(ctx.cwd)
  if (existing !== null && definesTable(outsideBunfigBlock(existing), 'lint')) {
    // TOML rejects a table defined twice, so the user's own lint settings have to go first.
    log.warn(t('bunLintExistingSection'))
    result.skipped.push(label)
    return result
  }
  if (hasEslintConfig(ctx)) {
    log.warn(t('bunLintNextToEslint'))
  }

  const next = upsertMarkerBlock(existing, `${BUNFIG_NOTE}\n\n${lintToml}`, BUNFIG_MARKERS)
  if (existing === null) {
    writeFileSync(target, next)
    result.created.push(label)
    return result
  }
  if (existing === next) {
    return result
  }
  writeFileSync(target, next)
  result.updated.push(label)
  return result
}

export const TOOLS: Tool[] = [
  {
    id: 'eslint-config',
    label: '@pleaseai/eslint-config (eslint.config.mjs)',
    packages: ['@pleaseai/eslint-config', 'eslint'],
    optionalPackages: ['eslint-plugin-slop', 'eslint-plugin-sonarjs'],
    apply: applyEslintConfig,
  },
  {
    id: 'prettier-config',
    label: '@pleaseai/prettier-config (package.json#prettier)',
    packages: ['@pleaseai/prettier-config', 'prettier'],
    apply: applyPrettierConfig,
  },
  {
    id: 'editorconfig',
    label: '@pleaseai/editorconfig (.editorconfig)',
    packages: ['@pleaseai/editorconfig'],
    apply: applyEditorConfig,
  },
  {
    id: 'agents-md',
    label: 'AGENTS.md (AI coding rules block)',
    packages: [],
    apply: applyAgentsMd,
  },
  {
    id: 'ast-grep',
    label: '@pleaseai/ast-grep-config (sgconfig.yml + please-style check)',
    // @ast-grep/cli is a peer of the rules package and an optional peer of
    // this CLI: installing it as a direct dependency links the `ast-grep` bin
    // (pnpm, and npm in some layouts, only link bins of direct dependencies)
    // and lets `please-style check` resolve it from the project.
    packages: ['@pleaseai/ast-grep-config', '@ast-grep/cli'],
    apply: applyAstGrep,
  },
  {
    id: 'bun-lint-config',
    label: '@pleaseai/bun-lint-config (bunfig.toml [lint])',
    packages: ['@pleaseai/bun-lint-config'],
    apply: applyBunLintConfig,
    optIn: true,
  },
]

export function findTool(id: string): Tool | undefined {
  return TOOLS.find(t => t.id === id)
}

export function defaultToolIds(tools: Tool[] = TOOLS): ToolId[] {
  return tools.flatMap(tool => tool.optIn === true ? [] : [tool.id])
}
