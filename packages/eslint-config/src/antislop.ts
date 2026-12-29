import type { OptionsAntislop, OptionsConfig, TypedFlatConfigItem } from '@antfu/eslint-config'
import type { Linter } from 'eslint'
import { GLOB_MARKDOWN, GLOB_MDX, isPackageInScope } from '@antfu/eslint-config'

type AntislopOption = OptionsConfig['antislop']
type Rules = Record<string, Linter.RuleEntry | undefined>

const SLOP = 'eslint-plugin-slop'
const SONARJS = 'eslint-plugin-sonarjs'

function pluginsOf({ slop, sonarjs }: OptionsAntislop): string[] {
  return [slop !== false && SLOP, sonarjs !== false && SONARJS].filter(name => name !== false)
}

export function resolveAntislop(
  option: AntislopOption,
  isInstalled: (name: string) => boolean = isPackageInScope,
): AntislopOption {
  if (option === false) {
    return false
  }
  const settings: OptionsAntislop = option === true ? { slop: true, sonarjs: true } : option ?? {}
  const {
    slop = isInstalled(SLOP),
    sonarjs = typeof settings.cognitiveComplexity === 'number' || isInstalled(SONARJS),
  } = settings
  const enabled = pluginsOf({ slop, sonarjs })
  if (enabled.length === 0) {
    return false
  }
  const missing = enabled.filter(name => !isInstalled(name))
  if (missing.length > 0) {
    throw new Error(
      `\`antislop\` requires ${missing.map(name => `\`${name}\``).join(' and ')}. `
      + `Install with \`bun add -D ${missing.join(' ')}\`, or set \`antislop: false\`.`,
    )
  }
  return option === undefined ? { slop, sonarjs } : { ...settings, slop, sonarjs }
}

function isOff(severity: Linter.RuleEntry): boolean {
  return severity === 'off' || severity === 0
}

function toWarning(entry: Linter.RuleEntry | undefined): Linter.RuleEntry | undefined {
  if (Array.isArray(entry)) {
    const [severity, ...rest] = entry
    return isOff(severity) ? entry : ['warn', ...rest]
  }
  return entry === undefined || isOff(entry) ? entry : 'warn'
}

function asWarnings(rules: Rules = {}): Rules {
  return Object.fromEntries(Object.entries(rules).map(([id, entry]) => [id, toWarning(entry)]))
}

/**
 * Lowers the universal rule to a warning in Markdown and MDX. The universal
 * entry has no `files`, so it runs only on files that another config already
 * selects. This entry must not have `files` either: they would make ESLint lint
 * `.md` and `.mdx` where no config parses them, and report parsing errors. Its
 * `ignores` leave out everything else instead.
 */
export function warnAboutAntislopInMarkdown(configs: TypedFlatConfigItem[]): TypedFlatConfigItem[] {
  return configs.flatMap(config => config.name === 'antfu/antislop/rules/universal'
    ? [config, {
        name: 'pleaseai/antislop/rules/markdown',
        ignores: ['**/*', `!${GLOB_MARKDOWN}`, `!${GLOB_MDX}`],
        rules: asWarnings(config.rules),
      }]
    : [config])
}
