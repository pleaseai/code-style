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
const OTHER_SCRIPT_GLOBAL = 'its fix rewrites the use of a global name, such as `Math`, also when the other script of the file declares or imports that name, which bun lint does not see'

/**
 * Rules that eslint-config turns on for the scripts of a component type and
 * the settings turn off there, with the reason. The ids are those of `bun lint`.
 */
export const LEFT_OUT_COMPONENT_RULES: Record<ComponentType, Record<string, string>> = {
  vue: {
    '@typescript-eslint/no-array-constructor': OTHER_SCRIPT_GLOBAL,
    '@typescript-eslint/no-wrapper-object-types': OTHER_SCRIPT_GLOBAL,
    'no-new-wrappers': OTHER_SCRIPT_GLOBAL,
    'no-var': NO_VAR,
    'prefer-exponentiation-operator': OTHER_SCRIPT_GLOBAL,
    'unused-imports/no-unused-imports': NO_UNUSED_IMPORTS,
  },
  svelte: {
    '@typescript-eslint/no-array-constructor': OTHER_SCRIPT_GLOBAL,
    'no-new-wrappers': OTHER_SCRIPT_GLOBAL,
    'prefer-exponentiation-operator': OTHER_SCRIPT_GLOBAL,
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

// `bun lint` checks each script of a Vue or Svelte file on its own, while ESLint reads both as one module.
const ACROSS_SCRIPTS = 'misses a problem whose parts are in both scripts of a file'
const OTHER_SCRIPT_NAME = 'also reports a global name that the other script of the file declares or imports'
const BOTH_SCRIPT_TYPES = ['vue', 'svelte'] as const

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
  '@eslint-community/eslint-comments/no-duplicate-disable': { types: BOTH_SCRIPT_TYPES, difference: ACROSS_SCRIPTS },
  '@eslint-community/eslint-comments/no-unlimited-disable': { types: COMPONENT_TYPES, difference: 'reports the line above the comment, and nothing for a comment that disables its own report' },
  '@eslint-community/eslint-comments/no-unused-enable': { types: BOTH_SCRIPT_TYPES, difference: 'also reports an enable comment for a rule that the other script of the file disables' },
  '@typescript-eslint/no-redeclare': { types: ['vue', 'svelte'], difference: 'also reports a class and an interface of the same name; in Svelte, ESLint reports nothing at the top level; in a Vue file, misses a name that both scripts declare' },
  'antfu/top-level-function': { types: ['svelte'], difference: 'also reports the functions at the top level, which ESLint does not see there in a Svelte file' },
  '@typescript-eslint/no-require-imports': { types: ['vue'], difference: OTHER_SCRIPT_NAME },
  '@typescript-eslint/no-unsafe-declaration-merging': { types: ['vue'], difference: 'reports a class and an interface of the same name once, not once for each, and misses them when each is in another script of a file' },
  '@typescript-eslint/no-unsafe-function-type': { types: ['vue'], difference: OTHER_SCRIPT_NAME },
  '@typescript-eslint/no-use-before-define': { types: ['svelte'], difference: 'misses a name that the instance script declares and the module script reads, and also reports an export in the instance script of a name of the module script' },
  '@typescript-eslint/prefer-promise-reject-errors': { types: BOTH_SCRIPT_TYPES, difference: OTHER_SCRIPT_NAME },
  'command/command': { types: COMPONENT_TYPES, difference: 'reports the line above the comment, and does not run a command above the first statement when more follow' },
  'import/first': { types: ['vue', 'svelte'], difference: 'reports late imports, which ESLint does not see in a Svelte file; in a Vue file, misses an import in the second script that follows code in the first' },
  'import/newline-after-import': { types: COMPONENT_TYPES, difference: 'reports the first line of an import that has several, not the last one' },
  'import/no-duplicates': { types: COMPONENT_TYPES, difference: 'reports the imports of one module as one problem, not one for each; in a Vue file, also misses them when they are in both scripts' },
  'no-alert': { types: BOTH_SCRIPT_TYPES, difference: OTHER_SCRIPT_NAME },
  'no-class-assign': { types: ['svelte'], difference: ACROSS_SCRIPTS },
  'no-cond-assign': { types: COMPONENT_TYPES, difference: 'reports each assignment twice' },
  'no-const-assign': { types: ['svelte'], difference: ACROSS_SCRIPTS },
  'no-control-regex': { types: COMPONENT_TYPES, difference: 'misses a tab character that is typed in the pattern' },
  'no-extend-native': { types: BOTH_SCRIPT_TYPES, difference: OTHER_SCRIPT_NAME },
  'no-func-assign': { types: ['svelte'], difference: ACROSS_SCRIPTS },
  'no-global-assign': { types: BOTH_SCRIPT_TYPES, difference: OTHER_SCRIPT_NAME },
  'no-import-assign': { types: ['svelte'], difference: ACROSS_SCRIPTS },
  'no-irregular-whitespace': { types: COMPONENT_TYPES, difference: 'misses irregular whitespace in a regular expression' },
  'no-lone-blocks': { types: COMPONENT_TYPES, difference: 'also reports an empty block of an `if`' },
  'no-new-func': { types: BOTH_SCRIPT_TYPES, difference: OTHER_SCRIPT_NAME },
  'no-new-native-nonconstructor': { types: ['svelte'], difference: OTHER_SCRIPT_NAME },
  'no-new-wrappers': { types: ['astro'], difference: 'also reports `new Symbol()`' },
  'no-obj-calls': { types: ['svelte'], difference: OTHER_SCRIPT_NAME },
  'no-restricted-globals': { types: BOTH_SCRIPT_TYPES, difference: OTHER_SCRIPT_NAME },
  'no-this-before-super': { types: ['svelte', 'astro'], difference: 'reports the line of the constructor' },
  'no-unmodified-loop-condition': { types: BOTH_SCRIPT_TYPES, difference: ACROSS_SCRIPTS },
  'no-useless-catch': { types: COMPONENT_TYPES, difference: 'reports the line of the `catch`, not of the `try`' },
  'prefer-object-has-own': { types: COMPONENT_TYPES, difference: 'does not report `value.hasOwnProperty()`, which `no-prototype-builtins` reports' },
  'prefer-regex-literals': { types: BOTH_SCRIPT_TYPES, difference: OTHER_SCRIPT_NAME },
  'prefer-template': { types: COMPONENT_TYPES, difference: 'reports only the outer one of two nested concatenations' },
  'regexp/no-invalid-regexp': { types: BOTH_SCRIPT_TYPES, difference: ACROSS_SCRIPTS },
  'regexp/no-legacy-features': { types: COMPONENT_TYPES, difference: 'also reports `pattern.compile()` on a variable' },
  'regexp/no-missing-g-flag': { types: COMPONENT_TYPES, difference: 'also reports a pattern from a variable or a constructor; misses a pattern that the other script of a Vue or Svelte file declares' },
  'regexp/sort-flags': { types: COMPONENT_TYPES, difference: 'misses the flags of a regular expression literal' },
  'symbol-description': { types: BOTH_SCRIPT_TYPES, difference: OTHER_SCRIPT_NAME },
  'vars-on-top': { types: BOTH_SCRIPT_TYPES, difference: 'does not report a `var` at the top of a script, which ESLint reports in every Svelte file, and in a Vue file when code of the other script precedes it' },
} satisfies ComponentDifferences
