import type { Linter } from 'eslint'
import type { ComponentType } from '../../src/component-rules'
import { compareIds } from '../../src/generate'
import { isOn } from '../../src/plugin-rules'
import { loadBuiltinRules } from '../../src/sources'

export interface LintToml {
  lint: { rules: Linter.RulesRecord, overrides: { files: string[], rules: Linter.RulesRecord }[] }
}

export const builtinIds = new Map(loadBuiltinRules().rules.flatMap(({ id, aliases }) => [id, ...aliases].map(name => [name, id] as const)))

/** Bun runs a core rule and its `@typescript-eslint` version as one rule in a component script. */
export function paired(id: string): string {
  return builtinIds.has(`@typescript-eslint/${id}`) ? `@typescript-eslint/${id}` : id
}

/** The rules that settings turn on for a component type. The lint command turns the default rules of `bun lint` off. */
export function rulesOn(toml: string, type: ComponentType): string[] {
  const { lint } = Bun.TOML.parse(toml) as LintToml
  const own = lint.overrides.filter(({ files }) => files.includes(`**/*.${type}`))
  if (own.length !== 1) {
    throw new Error(`Expected one override for ${type}, found ${own.length}`)
  }
  const written: Linter.RulesRecord = { ...lint.rules, ...own[0]!.rules }
  // The `@typescript-eslint` entry of a pair counts, whatever the core rule has.
  return Object.keys(written)
    .filter(id => isOn(written[id]) && !(paired(id) !== id && Object.hasOwn(written, paired(id))))
    .map(paired)
    .sort(compareIds)
}
