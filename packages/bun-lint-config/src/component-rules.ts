/**
 * The file types whose scripts the fast mode lints with a second `bun lint`
 * command. lint-fmt.toml and lint-plugins.toml have one override for each.
 */
export const COMPONENT_TYPES = ['vue', 'svelte', 'astro'] as const

/**
 * The options after `bun lint` for component scripts. The method is not
 * documented for this use: `--flavor=oxlint` makes `bun lint` read the files,
 * `--allow=correctness` leaves only the rules of bunfig.toml on, and the
 * plugin options add the native `import/*` and `n/*` rules.
 */
export const COMPONENT_LINT_ARGS = ['--flavor=oxlint', '--allow=correctness', '--import-plugin', '--node-plugin'] as const

export type ComponentType = (typeof COMPONENT_TYPES)[number]

const NO_UNUSED_IMPORTS = 'its fix deletes imports that only the template uses, which bun lint does not see'
const NO_VAR = 'its fix does not see the writes in the template, so it makes a `var` that only the template assigns a `const`, as it does with `export var`, a prop of Svelte 4'

/**
 * Rules that eslint-config turns on for the scripts of a component type and
 * the settings turn off there, with the reason. The ids are those of `bun lint`.
 */
export const LEFT_OUT_COMPONENT_RULES: Record<ComponentType, Record<string, string>> = {
  vue: {
    'no-var': NO_VAR,
    'unused-imports/no-unused-imports': NO_UNUSED_IMPORTS,
  },
  svelte: {
    'unused-imports/no-unused-imports': NO_UNUSED_IMPORTS,
    'import/no-mutable-exports': 'reports `export let`, which declares a prop in Svelte 4',
    'no-labels': 'reports the `$:` statements of Svelte',
    'no-undef-init': 'its fix turns `export let size = undefined`, an optional prop in Svelte 4, into a required one',
    'no-var': NO_VAR,
  },
  astro: {
    'no-undef': 'reports the global `Astro`; the ESLint config already turns it off for Vue and Svelte',
    'no-var': NO_VAR,
    'prefer-const': 'does not see the writes in the template, so its fix makes a variable that the template assigns a `const`',
    'unused-imports/no-unused-imports': NO_UNUSED_IMPORTS,
  },
}

/** What a rule does differently from ESLint in component scripts, on the cases of `component-parity.test.ts`. */
export interface ComponentDifference {
  types: readonly ComponentType[]
  difference: string
}

/** The differences by the `bun lint` id of the rule. */
export type ComponentDifferences = Record<string, ComponentDifference>

/** Rules that are on but report nothing in the scripts of `types`. */
export const UNREPORTED_COMPONENT_RULES = {
  '@typescript-eslint/consistent-type-imports': { types: ['vue'], difference: 'is skipped in Vue scripts, where the template may use the import as a value' },
  '@typescript-eslint/dot-notation': { types: COMPONENT_TYPES, difference: 'has no native version with this method' },
  '@typescript-eslint/no-implied-eval': { types: COMPONENT_TYPES, difference: 'has no native version with this method' },
  '@typescript-eslint/no-unused-vars': { types: COMPONENT_TYPES, difference: 'is skipped, because the template may use the variable' },
  'prefer-const': { types: ['vue', 'svelte'], difference: 'is skipped, because the template may assign the variable' },
  'react/jsx-curly-brace-presence': { types: ['vue'], difference: 'is one of the React rules, which are off with this method' },
  'unicode-bom': { types: COMPONENT_TYPES, difference: 'does not see the start of the file, which is outside the script' },
} satisfies ComponentDifferences

/** Rules that report most problems as ESLint does. */
export const KNOWN_COMPONENT_DIFFERENCES = {
  '@eslint-community/eslint-comments/no-aggregating-enable': { types: COMPONENT_TYPES, difference: 'reports the line above the comment' },
  '@eslint-community/eslint-comments/no-unlimited-disable': { types: COMPONENT_TYPES, difference: 'reports the line above the comment, and nothing for a comment that disables its own report' },
  '@typescript-eslint/no-redeclare': { types: ['vue', 'svelte'], difference: 'also reports a class and an interface of the same name; in Svelte, ESLint reports nothing at the top level' },
  'antfu/top-level-function': { types: ['svelte'], difference: 'also reports the functions at the top level, which ESLint does not see there in a Svelte file' },
  'command/command': { types: COMPONENT_TYPES, difference: 'reports the line above the comment, and does not run a command above the first statement when more follow' },
  'import/first': { types: ['vue', 'svelte'], difference: 'reports late imports, which ESLint does not see in a Svelte file; in a Vue file, misses an import in the second script that follows code in the first' },
  'import/newline-after-import': { types: COMPONENT_TYPES, difference: 'reports the first line of an import that has several, not the last one' },
  'no-control-regex': { types: COMPONENT_TYPES, difference: 'misses a tab character that is typed in the pattern' },
  'no-irregular-whitespace': { types: COMPONENT_TYPES, difference: 'misses irregular whitespace in a regular expression' },
  'no-lone-blocks': { types: COMPONENT_TYPES, difference: 'also reports an empty block of an `if`' },
  'no-new-wrappers': { types: COMPONENT_TYPES, difference: 'also reports `new Symbol()`' },
  'no-this-before-super': { types: ['svelte', 'astro'], difference: 'reports the line of the constructor' },
  'no-useless-catch': { types: COMPONENT_TYPES, difference: 'reports the line of the `catch`, not of the `try`' },
  'prefer-object-has-own': { types: COMPONENT_TYPES, difference: 'does not report `value.hasOwnProperty()`, which `no-prototype-builtins` reports' },
  'prefer-template': { types: COMPONENT_TYPES, difference: 'reports only the outer one of two nested concatenations' },
  'regexp/no-legacy-features': { types: COMPONENT_TYPES, difference: 'also reports `pattern.compile()` on a variable' },
  'regexp/no-missing-g-flag': { types: COMPONENT_TYPES, difference: 'also reports a pattern from a variable or a constructor' },
  'regexp/sort-flags': { types: COMPONENT_TYPES, difference: 'misses the flags of a regular expression literal' },
  'vars-on-top': { types: ['svelte'], difference: 'does not report `var` at the top of the script, which ESLint reports in every Svelte file' },
} satisfies ComponentDifferences
