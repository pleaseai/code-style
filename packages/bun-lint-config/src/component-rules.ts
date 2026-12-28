/**
 * The file types whose scripts the fast mode lints with a second `bun lint`
 * command. lint-fmt.toml and lint-plugins.toml have one override for each.
 */
export const COMPONENT_TYPES = ['vue', 'svelte', 'astro'] as const

export type ComponentType = (typeof COMPONENT_TYPES)[number]

const NO_UNUSED_IMPORTS = 'its fix deletes imports that only the template uses, which bun lint does not see'

/**
 * Rules that eslint-config turns on for the scripts of a component type and
 * the settings turn off there, with the reason. The ids are those of `bun lint`.
 */
export const LEFT_OUT_COMPONENT_RULES: Record<ComponentType, Record<string, string>> = {
  vue: {
    'unused-imports/no-unused-imports': NO_UNUSED_IMPORTS,
  },
  svelte: {
    'unused-imports/no-unused-imports': NO_UNUSED_IMPORTS,
    'import/no-mutable-exports': 'reports `export let`, which declares a prop in Svelte 4',
    'no-labels': 'reports the `$:` statements of Svelte',
  },
  astro: {
    'no-undef': 'reports the global `Astro`; the ESLint config already turns it off for Vue and Svelte',
    'unused-imports/no-unused-imports': NO_UNUSED_IMPORTS,
  },
}
