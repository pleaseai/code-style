import type { JsonValue, PackageJson, PackageManager } from './fs-utils.js'
import type { Language } from './languages.js'
import type { Tool, ToolApplyResult, ToolContext } from './tools.js'
import { spawnSync } from 'node:child_process'
import { existsSync } from 'node:fs'
import { resolve } from 'node:path'
import process from 'node:process'
import { cancel, confirm, intro, isCancel, log, multiselect, outro, select, spinner } from '@clack/prompts'
import { antislopStatus } from './antislop.js'
import { applyAgentsMd, defaultToolIds, TOOLS } from './appliers.js'
import { AST_GREP_CONFIG_SPEC, AST_GREP_SPEC } from './ast-grep-package.js'
import { hasBunLintBlock, hasFormatSettings, usesFastMode, usesPluginRules } from './bunfig.js'
import { MissingDependencyError } from './check/errors.js'
import { ignoredNames } from './disable-comments.js'
import { hasComponentFiles } from './fast-files.js'
import {
  assertFastModeBun,
  assertFastModeFiles,
  assertFastModePossible,
  bunStatus,
  dropReplacedFormatSettings,
  FAST_MODE_TOOLS,
  fastModeConflicts,
  REPLACED_TOOL_IDS,
} from './fast-mode.js'
import { askPluginRules, installPluginPackages, leftoverPluginPackages, leftoverPluginRuleEntries, missingPluginPackages } from './fast-plugins.js'
import { checksComponentScripts, fastModeScripts, missingDataChecks, readScripts } from './fast-scripts.js'
import {
  detectPackageManager,
  execCommand,
  installCommand,
  isPackageInstalled,
  readFileOrNull,
  readPackageJson,
} from './fs-utils.js'
import { assertGuidesWritable } from './guides.js'
import { t } from './i18n.js'
import { detectLanguages, guidePathsFromAgentsBlock, LANGUAGES } from './languages.js'
import { mergeResults } from './tools.js'

export interface CommandOptions {
  cwd: string
  autoAccept: boolean
  languages?: Language[]
  /** `init --fast`: set up the fast lint mode without asking. */
  fast?: boolean
  /** `init --plugins`: turn on the plugin rules of the fast mode. */
  plugins?: boolean
}

function hasPackageJson(cwd: string): boolean {
  return existsSync(resolve(cwd, 'package.json'))
}

function reportResults(result: ToolApplyResult): void {
  for (const f of result.created) {
    log.success(t('created')(f))
  }
  for (const f of result.updated) {
    log.success(t('updated')(f))
  }
  for (const f of result.skipped) {
    log.warn(t('skipped')(f))
  }
}

function toolOptions(available: Tool[], pkg: PackageJson | undefined): Array<{ value: string, label: string }> {
  return available.map((tool) => {
    const installed = pkg !== undefined
      && tool.packages.length > 0
      && tool.packages.some(p => isPackageInstalled(pkg, p))
    return {
      value: tool.id,
      label: installed ? `${tool.label} ${t('alreadyInstalled')}` : tool.label,
    }
  })
}

async function chooseLanguages(opts: CommandOptions): Promise<Language[]> {
  const detected = detectLanguages(opts.cwd)
  if (opts.autoAccept) {
    return detected
  }
  const chosen = await multiselect({
    message: t('selectLanguages'),
    options: LANGUAGES.map(value => ({ value, label: value })),
    initialValues: detected,
    required: false,
  })
  if (isCancel(chosen)) {
    cancel(t('cancelled'))
    process.exit(0)
  }
  return chosen
}

function installPackages(pm: PackageManager, packages: string[], cwd: string): void {
  if (packages.length === 0) {
    return
  }
  const [cmd, args] = installCommand(pm, packages, cwd)
  const spin = spinner()
  spin.start(t('installing'))
  const res = spawnSync(cmd, args, {
    cwd,
    stdio: 'inherit',
  })
  if (res.status !== 0) {
    spin.stop(t('installFailed'))
    process.exit(1)
  }
  spin.stop(t('installDone'))
}

const PACKAGE_SPECS = new Map([
  ['@ast-grep/cli', AST_GREP_SPEC],
  ['@pleaseai/ast-grep-config', AST_GREP_CONFIG_SPEC],
])

function installToolPackages(pm: PackageManager, tools: Tool[], cwd: string): void {
  installPackages(pm, Array.from(
    new Set(tools.flatMap(tool => [...tool.packages, ...(tool.optionalPackages ?? [])])),
    name => PACKAGE_SPECS.get(name) ?? name,
  ), cwd)
}

function formatInstallCommand(pm: PackageManager, packages: string[], cwd: string): string {
  const [cmd, args] = installCommand(pm, packages, cwd)
  // Some shells give `^` a meaning of its own.
  return [cmd, ...args].map(arg => arg.includes('^') ? `"${arg}"` : arg).join(' ')
}

async function offerAntislopInstall(opts: CommandOptions): Promise<void> {
  const { applies, missing } = antislopStatus(opts.cwd)
  if (!applies || missing.length === 0) {
    return
  }
  const pm = detectPackageManager(opts.cwd)
  const command = formatInstallCommand(pm, missing, opts.cwd)
  let install = opts.autoAccept
  if (!install && process.stdin.isTTY) {
    const answer = await confirm({
      message: t('antislopConfirm')(missing.join(', '), command),
      initialValue: true,
    })
    install = !isCancel(answer) && answer
  }
  if (!install) {
    log.info(t('antislopNotInstalled')(command))
    return
  }
  installPackages(pm, missing, opts.cwd)
  log.info(t('antislopNextSteps')(execCommand(pm)))
}

/** Asks for the setup. `--yes` keeps the one the project has, and a project without one gets the ESLint setup. */
async function chooseFastMode(opts: CommandOptions): Promise<boolean> {
  const current = usesFastMode(opts.cwd)
  if (opts.autoAccept) {
    return current
  }
  const answer = await select({
    message: t('selectSetup'),
    options: [
      { value: false, label: t('setupEslint') },
      { value: true, label: t('setupFast') },
    ],
    initialValue: current,
  })
  if (isCancel(answer)) {
    cancel(t('cancelled'))
    process.exit(0)
  }
  if (current && !answer) {
    throw new Error(t('leaveFastMode'))
  }
  return answer
}

/** `--plugins` turns the rules on, and only the question of an interactive `init` turns them off. */
async function choosePluginRules(opts: CommandOptions): Promise<boolean> {
  if (opts.plugins === true) {
    return true
  }
  return opts.fast === true || opts.autoAccept ? usesPluginRules(opts.cwd) : askPluginRules(opts.cwd)
}

interface Setup {
  fast: boolean
  plugins: boolean
}

/** Which setup this run applies, and whether it takes the plugin rules away. Changes nothing. */
async function chooseSetup(opts: CommandOptions, withPackages: boolean): Promise<Setup & { dropsPlugins: boolean }> {
  // Without --fast, --plugins works only in a project that already uses the fast mode, and it keeps that setup.
  const keepsFast = opts.plugins === true && opts.fast !== true
  if (keepsFast && !(withPackages && usesFastMode(opts.cwd))) {
    throw new Error(t('pluginsNeedFast'))
  }
  const fast = opts.fast === true || keepsFast || (withPackages && await chooseFastMode(opts))
  if (fast) {
    assertFastModePossible(opts.cwd, withPackages)
  }
  const plugins = fast && await choosePluginRules(opts)
  return { fast, plugins, dropsPlugins: fast && !plugins && usesPluginRules(opts.cwd) }
}

/** Installs what the setup needs, and throws when the installed packages cannot carry the fast mode. */
function installSetup(pm: PackageManager, tools: Tool[], cwd: string, { fast, plugins }: Setup): void {
  installToolPackages(pm, tools, cwd)
  if (!fast) {
    return
  }
  assertFastModeFiles(cwd)
  assertFastModeBun(cwd)
  if (plugins) {
    installPluginPackages(cwd, pm, specs => installPackages(pm, specs, cwd))
  }
}

/** What turning the plugin rules off leaves for the user to remove. */
function reportDroppedPlugins(cwd: string): void {
  const leftover = leftoverPluginPackages(cwd)
  if (leftover.length > 0) {
    log.info(t('pluginsLeftover')(leftover.join(', ')))
  }
  const entries = leftoverPluginRuleEntries(cwd)
  if (entries.length > 0) {
    log.warn(t('pluginsRuleEntries')(entries.join(', ')))
  }
}

async function selectTools(opts: CommandOptions, available: Tool[], pkg: PackageJson | undefined): Promise<Tool[]> {
  const selectedIds = opts.autoAccept
    ? defaultToolIds(available)
    : await multiselect({
        message: t('selectTools'),
        options: toolOptions(available, pkg),
        required: false,
      })
  if (isCancel(selectedIds)) {
    cancel(t('cancelled'))
    process.exit(0)
  }
  return (selectedIds as string[])
    .map(id => available.find(tool => tool.id === id))
    .filter((tool): tool is Tool => tool !== undefined)
}

export async function runInit(opts: CommandOptions): Promise<void> {
  intro(t('appTitle'))

  const withPackages = hasPackageJson(opts.cwd)
  const pm = withPackages ? detectPackageManager(opts.cwd) : undefined
  const pkg = withPackages ? readPackageJson(opts.cwd) : undefined
  if (pm !== undefined) {
    log.info(t('detectedPm')(pm))
  }

  const { fast, plugins, dropsPlugins } = await chooseSetup(opts, withPackages)

  const available = withPackages ? TOOLS : TOOLS.filter(tool => tool.packages.length === 0)
  const selectedTools = fast ? FAST_MODE_TOOLS : await selectTools(opts, available, pkg)
  if (selectedTools.length === 0) {
    log.warn(t('nothingSelected'))
    outro(t('done'))
    return
  }

  const withGuides = selectedTools.some(tool => tool.id === 'agents-md')
  const languages = opts.languages === undefined && withGuides ? await chooseLanguages(opts) : opts.languages
  if (withGuides) {
    // Fail before installing anything rather than leave a half-configured project.
    assertGuidesWritable(opts.cwd, languages ?? [])
  }

  if (fast) {
    dropReplacedFormatSettings(opts.cwd)
  }

  // 1. Install packages (de-duped) for selected tools.
  if (pm !== undefined) {
    installSetup(pm, selectedTools, opts.cwd, { fast, plugins })
  }

  // 2. Apply each tool's side-effects.
  const ctx: ToolContext = {
    cwd: opts.cwd,
    autoAccept: opts.autoAccept,
    selectedToolIds: selectedTools.map(tool => tool.id),
    languages,
    fast,
    plugins,
  }
  const results: ToolApplyResult[] = []
  for (const tool of selectedTools) {
    results.push(await tool.apply(ctx))
  }

  reportResults(mergeResults(results))
  if (dropsPlugins) {
    reportDroppedPlugins(opts.cwd)
  }
  outro(t('done'))
}

export async function runUpdate(opts: CommandOptions): Promise<void> {
  intro(t('appTitle'))
  const result = await applyAgentsMd({ cwd: opts.cwd, autoAccept: true, selectedToolIds: [], languages: opts.languages })
  reportResults(result)
  log.success(t('agentsBlockUpdated'))
  if (!usesFastMode(opts.cwd)) {
    await offerAntislopInstall(opts)
  }
  outro(t('done'))
}

function logPresence(cwd: string, path: string): void {
  const exists = existsSync(resolve(cwd, path))
  log.info(`  ${path}: ${exists ? t('doctorOk') : t('doctorMissing')}`)
}

function toolStatus(tool: Tool, pkg: PackageJson, fast: boolean): string {
  if (tool.packages.every(p => isPackageInstalled(pkg, p))) {
    return t('doctorOk')
  }
  return tool.optIn === true && !fast ? t('doctorNotSelected') : t('doctorMissing')
}

function logPackageTools(cwd: string, fast: boolean): void {
  const pkg = readPackageJson(cwd)
  log.info(`  ${t('detectedPm')(detectPackageManager(cwd))}`)

  for (const tool of TOOLS) {
    if (tool.packages.length === 0 || (fast && REPLACED_TOOL_IDS.includes(tool.id))) {
      continue
    }
    log.info(`  ${tool.label}: ${toolStatus(tool, pkg, fast)}`)
  }
}

function logAntislop(cwd: string): void {
  const { optedOut, plugins, missing } = antislopStatus(cwd)
  if (optedOut) {
    log.info(`  ${t('doctorAntislopOff')}`)
    return
  }
  for (const { name, installed } of plugins) {
    log.info(`  ${installed ? `${name} (antislop): ${t('doctorOk')}` : t('doctorAntislopMissing')(name)}`)
  }
  if (missing.length > 0) {
    log.info(`  ${t('doctorAntislopInstall')(formatInstallCommand(detectPackageManager(cwd), missing, cwd))}`)
  }
}

function logLanguages(opts: CommandOptions): void {
  if (opts.languages !== undefined) {
    log.info(`  ${t('doctorSelectedLanguages')(opts.languages.join(', '))}`)
    return
  }
  const languages = detectLanguages(opts.cwd)
  log.info(`  ${languages.length > 0 ? t('doctorLanguages')(languages.join(', ')) : t('doctorNoLanguages')}`)
}

function scriptStatus(current: JsonValue | undefined, command: string): string {
  if (current === command) {
    return t('doctorOk')
  }
  return current === undefined ? t('doctorMissing') : t('doctorScriptDiffers')(command)
}

function logPluginRules(cwd: string): void {
  if (!usesPluginRules(cwd)) {
    log.info(`  ${t('doctorPluginsOff')}`)
    return
  }
  log.info(`  ${t('doctorPluginsOn')}`)
  const missing = missingPluginPackages(cwd)
  if (missing === null) {
    log.warn(`  ${t('doctorPluginsUnknown')}`)
  }
  for (const name of missing ?? []) {
    log.info(`  ${name}: ${t('doctorMissing')}`)
  }
}

function logComponentChecks(cwd: string, needed: boolean): void {
  const stale = (['lint', 'lint:fix'] as const).filter(name => checksComponentScripts(cwd, name) !== needed)
  if (stale.length > 0) {
    log.warn(`  ${t(needed ? 'doctorComponentsUnchecked' : 'doctorComponentsGone')(stale.join(', '))}`)
  }
}

function logDataChecks(cwd: string): void {
  for (const { files, command } of missingDataChecks(cwd)) {
    log.warn(`  ${t('doctorDataUnchecked')(files, command)}`)
  }
}

function logDisableComments(cwd: string): void {
  const install = (name: string): string => formatInstallCommand(detectPackageManager(cwd), [name], cwd)
  const logUnchecked = (reason: string): void => log.warn(`  ${t('doctorCommentsUnchecked')(reason)}`)
  try {
    const names = ignoredNames(cwd)
    if (names === null) {
      logUnchecked(t('doctorNoRuleNames')(install('@pleaseai/bun-lint-config@latest')))
    }
    else if (names.length === 0) {
      log.info(`  ${t('doctorDisableComments')}: ${t('doctorOk')}`)
    }
    else {
      for (const [kind, heading] of [['renamed', 'doctorIgnoredNames'], ['useless', 'doctorUselessNames'], ['yaml', 'doctorYamlNames']] as const) {
        const lines = names.filter(found => found.kind === kind)
          .map(found => `    ${found.file}:${found.line}  ${found.name}${'use' in found ? ` -> ${found.use}` : ''}`)
        if (lines.length > 0) {
          log.warn([`  ${t(heading)}`, ...lines].join('\n'))
        }
      }
    }
  }
  catch (error) {
    // Whatever went wrong, `doctor` goes on with its other checks.
    logUnchecked(error instanceof MissingDependencyError && error.dependency === '@ast-grep/cli' ? t('doctorNoAstGrep')(install(AST_GREP_SPEC)) : (error as Error).message)
  }
}

function logFastMode(cwd: string): void {
  log.info(`${t('doctorFastHeading')}:`)
  const bun = bunStatus(cwd)
  const bunLine = bun.ok ? `Bun ${bun.version}: ${t('doctorOk')}` : bun.problem
  log.info(`  ${bunLine}`)
  log.info(`  bunfig.toml [fmt]: ${hasFormatSettings(cwd) ? t('doctorOk') : t('doctorMissing')}`)
  logPluginRules(cwd)

  const scripts = readScripts(cwd)
  const hasComponents = hasComponentFiles(cwd)
  for (const [name, command] of Object.entries(fastModeScripts(cwd, hasComponents))) {
    log.info(`  package.json#scripts.${name}: ${scriptStatus(scripts[name], command)}`)
  }
  logComponentChecks(cwd, hasComponents)
  logDataChecks(cwd)
  logDisableComments(cwd)
  for (const conflict of fastModeConflicts(cwd)) {
    log.warn(`  ${t('doctorConflict')(conflict)}`)
  }
}

export function runDoctor(opts: CommandOptions): void {
  log.info(`${t('doctorHeading')}:`)

  const packageBased = hasPackageJson(opts.cwd)
  const fast = packageBased && usesFastMode(opts.cwd)
  if (packageBased) {
    logPackageTools(opts.cwd, fast)
    if (!fast) {
      logAntislop(opts.cwd)
    }
  }

  logLanguages(opts)

  // File presence checks. Without a package.json, init offers only the AGENTS.md block.
  const files = packageBased
    ? [...(fast ? [] : ['eslint.config.mjs']), '.editorconfig', 'AGENTS.md', 'sgconfig.yml']
    : ['AGENTS.md']
  for (const f of files) {
    logPresence(opts.cwd, f)
  }
  // bun-lint-config is opt-in, so its bunfig.toml block is checked only once the package is installed.
  if (packageBased && isPackageInstalled(readPackageJson(opts.cwd), '@pleaseai/bun-lint-config')) {
    log.info(`  bunfig.toml: ${hasBunLintBlock(opts.cwd) ? t('doctorOk') : t('doctorMissing')}`)
  }

  for (const guide of guidePathsFromAgentsBlock(readFileOrNull(resolve(opts.cwd, 'AGENTS.md'))) ?? []) {
    logPresence(opts.cwd, guide)
  }

  if (fast) {
    logFastMode(opts.cwd)
  }
}
