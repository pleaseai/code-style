import type { ComponentType } from '../src/component-rules'

/** The differences that Vue and Svelte files have in common. */
function inVueAndSvelte(type: 'vue' | 'svelte') {
  return {
    '@eslint-community/eslint-comments/no-duplicate-disable': [
      `-${type}/two-scripts/duplicate-disable/ts.${type}:7`,
    ],
    '@eslint-community/eslint-comments/no-unused-enable': [
      `+${type}/two-scripts/enable/ts.${type}:7`,
    ],
    'no-unmodified-loop-condition': [
      `-${type}/two-scripts/loop-condition/ts.${type}:10`,
    ],
    'regexp/no-invalid-regexp': [
      `-${type}/two-scripts/pattern-source/ts.${type}:6`,
    ],
    'no-alert': [
      `+${type}/two-scripts/imported-global/ts.${type}:6`,
    ],
    'no-extend-native': [
      `+${type}/two-scripts/imported-global/ts.${type}:7`,
    ],
    'no-new-func': [
      `+${type}/two-scripts/imported-global/ts.${type}:9,9`,
    ],
    '@typescript-eslint/prefer-promise-reject-errors': [
      `+${type}/two-scripts/imported-global/ts.${type}:9`,
    ],
    'prefer-regex-literals': [
      `+${type}/two-scripts/imported-global-calls/ts.${type}:11`,
      `+${type}/two-scripts/imported-global-calls/ts.${type}:11`,
      `+${type}/two-scripts/imported-global-calls/ts.${type}:11`,
      `+${type}/two-scripts/imported-global/ts.${type}:9`,
    ],
    'symbol-description': [
      `+${type}/two-scripts/imported-global/ts.${type}:9`,
    ],
    'no-global-assign': [
      `+${type}/two-scripts/declared-global/ts.${type}:7`,
    ],
    'no-restricted-globals': [
      `+${type}/two-scripts/declared-global/ts.${type}:8`,
    ],
    '@eslint-community/eslint-comments/no-aggregating-enable': [
      `+${type}/@eslint-community/eslint-comments/no-aggregating-enable/0/js.${type}:4`,
      `+${type}/@eslint-community/eslint-comments/no-aggregating-enable/0/ts.${type}:4`,
      `-${type}/@eslint-community/eslint-comments/no-aggregating-enable/0/js.${type}:5`,
      `-${type}/@eslint-community/eslint-comments/no-aggregating-enable/0/ts.${type}:5`,
    ],
    '@eslint-community/eslint-comments/no-unlimited-disable': [
      `+${type}/@eslint-community/eslint-comments/no-unlimited-disable/0/js.${type}:1`,
      `+${type}/@eslint-community/eslint-comments/no-unlimited-disable/0/ts.${type}:1`,
      `-${type}/@eslint-community/eslint-comments/no-unlimited-disable/0/js.${type}:3`,
      `-${type}/@eslint-community/eslint-comments/no-unlimited-disable/0/ts.${type}:3`,
      `-${type}/@eslint-community/eslint-comments/no-unlimited-disable/1/js.${type}:2`,
      `-${type}/@eslint-community/eslint-comments/no-unlimited-disable/1/ts.${type}:2`,
    ],
    'command/command': [
      `+${type}/command/command/0/ts.${type}:2`,
      `-${type}/command/command/0/ts.${type}:3`,
      `-${type}/command/command/1/js.${type}:3`,
      `-${type}/command/command/1/ts.${type}:3`,
    ],
    'import/newline-after-import': [
      `+${type}/import/newline-after-import/js.${type}:2`,
      `+${type}/import/newline-after-import/ts.${type}:2`,
      `-${type}/import/newline-after-import/js.${type}:4`,
      `-${type}/import/newline-after-import/ts.${type}:4`,
    ],
    'no-control-regex': [
      `+${type}/two-scripts/imported-global-calls/ts.${type}:11`,
      `-${type}/regexp/control-character-escape/0/js.${type}:4`,
      `-${type}/regexp/control-character-escape/0/ts.${type}:4`,
    ],
    'no-cond-assign': [
      `+${type}/no-cond-assign/js.${type}:3`,
      `+${type}/no-cond-assign/ts.${type}:3`,
    ],
    'no-irregular-whitespace': [
      `-${type}/regexp/no-invisible-character/0/js.${type}:2`,
      `-${type}/regexp/no-invisible-character/0/js.${type}:3`,
      `-${type}/regexp/no-invisible-character/0/ts.${type}:2`,
      `-${type}/regexp/no-invisible-character/0/ts.${type}:3`,
    ],
    'no-lone-blocks': [
      `+${type}/no-empty/js.${type}:3`,
      `+${type}/no-empty/ts.${type}:3`,
    ],
    'no-useless-catch': [
      `+${type}/no-useless-catch/js.${type}:6,7`,
      `+${type}/no-useless-catch/ts.${type}:6,7`,
      `-${type}/no-useless-catch/js.${type}:3`,
      `-${type}/no-useless-catch/ts.${type}:3`,
    ],
    'prefer-template': [
      `-${type}/prefer-template/js.${type}:4`,
      `-${type}/prefer-template/ts.${type}:4`,
    ],
    'regexp/no-legacy-features': [
      `+${type}/regexp/no-legacy-features/1/js.${type}:3`,
      `+${type}/regexp/no-legacy-features/1/ts.${type}:3`,
    ],
    'regexp/no-missing-g-flag': [
      `+${type}/regexp/no-missing-g-flag/1/ts.${type}:4`,
      `-${type}/two-scripts/pattern-flag/ts.${type}:6`,
    ],
    'regexp/sort-flags': [
      `-${type}/regexp/sort-flags/0/js.${type}:2`,
      `-${type}/regexp/sort-flags/0/ts.${type}:2`,
    ],
    'no-console': [
      `+${type}/two-scripts/imported-global-calls/ts.${type}:6`,
    ],
    'no-eval': [
      `+${type}/two-scripts/imported-global-calls/ts.${type}:7`,
    ],
    'accessor-pairs': [
      `+${type}/two-scripts/imported-global-calls/ts.${type}:9`,
    ],
    'no-async-promise-executor': [
      `+${type}/two-scripts/imported-global-calls/ts.${type}:10`,
    ],
    'no-regex-spaces': [
      `+${type}/two-scripts/imported-global-calls/ts.${type}:11`,
    ],
    'regexp/prefer-d': [
      `+${type}/two-scripts/imported-global-calls/ts.${type}:11`,
    ],
  }
}

/**
 * The problems that only one of the two linters reports for the rules in `KNOWN_COMPONENT_DIFFERENCES`, on the cases
 * of `component-parity.test.ts`, as `-` (only ESLint) and `+` (only `bun lint`), then the file and its lines.
 */
export const EXPECTED_DIFFERENCES: Record<ComponentType, Record<string, string[]>> = {
  vue: {
    '@typescript-eslint/no-redeclare': [
      '+vue/@typescript-eslint/no-unsafe-declaration-merging/ts.vue:2,5',
      '-vue/two-scripts/redeclare/ts.vue:6',
    ],
    'import/first': [
      '-vue/import/first/two-scripts.vue:6',
    ],
    'vars-on-top': [
      '-vue/two-scripts/var-after-code/ts.vue:8',
    ],
    ...inVueAndSvelte('vue'),
    'import/no-duplicates': [
      '-vue/import/no-duplicates/js.vue:3',
      '-vue/import/no-duplicates/ts.vue:3',
      '-vue/two-scripts/duplicate-import/ts.vue:2',
      '-vue/two-scripts/duplicate-import/ts.vue:6',
    ],
    '@typescript-eslint/no-unsafe-declaration-merging': [
      '-vue/@typescript-eslint/no-unsafe-declaration-merging/ts.vue:5',
      '-vue/two-scripts/merged-declaration/ts.vue:2',
    ],
    '@typescript-eslint/no-require-imports': [
      '+vue/two-scripts/imported-global/ts.vue:9',
    ],
    '@typescript-eslint/no-unsafe-function-type': [
      '+vue/two-scripts/declared-type/ts.vue:7',
    ],
  },
  svelte: {
    '@typescript-eslint/no-redeclare': [
      '+svelte/@typescript-eslint/no-redeclare/js.svelte:2,3',
      '+svelte/@typescript-eslint/no-redeclare/ts.svelte:2,3',
      '+svelte/@typescript-eslint/no-unsafe-declaration-merging/ts.svelte:2,5',
    ],
    'antfu/top-level-function': [
      '+svelte/sonarjs/no-use-of-empty-return-value/1/ts.svelte:2',
    ],
    'import/first': [
      '+svelte/import/first/js.svelte:3',
      '+svelte/import/first/ts.svelte:3',
    ],
    'import/no-duplicates': [
      '-svelte/import/no-duplicates/js.svelte:3',
      '-svelte/import/no-duplicates/ts.svelte:3',
    ],
    'no-this-before-super': [
      '+svelte/no-this-before-super/js.svelte:3',
      '+svelte/no-this-before-super/ts.svelte:3',
      '-svelte/no-this-before-super/js.svelte:4',
      '-svelte/no-this-before-super/ts.svelte:4',
    ],
    'vars-on-top': [
      '-svelte/@typescript-eslint/no-redeclare/js.svelte:2',
      '-svelte/@typescript-eslint/no-redeclare/js.svelte:3',
      '-svelte/@typescript-eslint/no-redeclare/ts.svelte:2',
      '-svelte/@typescript-eslint/no-redeclare/ts.svelte:3',
      '-svelte/no-var/js.svelte:2',
      '-svelte/no-var/ts.svelte:2',
      '-svelte/two-scripts/var-after-code/ts.svelte:8',
    ],
    ...inVueAndSvelte('svelte'),
    'no-new-native-nonconstructor': [
      '+svelte/two-scripts/imported-global/ts.svelte:9',
    ],
    'no-obj-calls': [
      '+svelte/two-scripts/imported-global/ts.svelte:8',
    ],
    'no-import-assign': [
      '-svelte/two-scripts/assignment/ts.svelte:10',
    ],
    'no-class-assign': [
      '-svelte/two-scripts/assignment/ts.svelte:11',
    ],
    'no-func-assign': [
      '-svelte/two-scripts/assignment/ts.svelte:12',
    ],
    'no-const-assign': [
      '-svelte/two-scripts/assignment/ts.svelte:13',
    ],
    '@typescript-eslint/no-use-before-define': [
      '+svelte/two-scripts/export-of-module-name/ts.svelte:6',
      '-svelte/two-scripts/use-before-define/ts.svelte:3',
    ],
  },
  astro: {
    '@eslint-community/eslint-comments/no-aggregating-enable': [
      '+astro/@eslint-community/eslint-comments/no-aggregating-enable/0/ts.astro:4',
      '-astro/@eslint-community/eslint-comments/no-aggregating-enable/0/ts.astro:5',
    ],
    '@eslint-community/eslint-comments/no-unlimited-disable': [
      '+astro/@eslint-community/eslint-comments/no-unlimited-disable/0/ts.astro:1',
      '-astro/@eslint-community/eslint-comments/no-unlimited-disable/0/ts.astro:3',
      '-astro/@eslint-community/eslint-comments/no-unlimited-disable/1/ts.astro:2',
    ],
    'command/command': [
      '+astro/command/command/0/ts.astro:2',
      '-astro/command/command/0/ts.astro:3',
      '-astro/command/command/1/ts.astro:3',
    ],
    'import/newline-after-import': [
      '+astro/import/newline-after-import/ts.astro:2',
      '-astro/import/newline-after-import/ts.astro:4',
    ],
    'import/no-duplicates': [
      '-astro/import/no-duplicates/ts.astro:3',
    ],
    'no-cond-assign': [
      '+astro/no-cond-assign/ts.astro:3',
    ],
    'no-control-regex': [
      '-astro/regexp/control-character-escape/0/ts.astro:4',
    ],
    'no-irregular-whitespace': [
      '-astro/regexp/no-invisible-character/0/ts.astro:2',
      '-astro/regexp/no-invisible-character/0/ts.astro:3',
    ],
    'no-lone-blocks': [
      '+astro/no-empty/ts.astro:3',
    ],
    'no-this-before-super': [
      '+astro/no-this-before-super/ts.astro:3',
      '-astro/no-this-before-super/ts.astro:4',
    ],
    'no-useless-catch': [
      '+astro/no-useless-catch/ts.astro:6,7',
      '-astro/no-useless-catch/ts.astro:3',
    ],
    'prefer-object-has-own': [
      '-astro/no-prototype-builtins/ts.astro:3',
    ],
    'prefer-template': [
      '-astro/prefer-template/ts.astro:4',
    ],
    'regexp/no-legacy-features': [
      '+astro/regexp/no-legacy-features/1/ts.astro:3',
    ],
    'regexp/no-missing-g-flag': [
      '+astro/regexp/no-missing-g-flag/1/ts.astro:4',
    ],
    'regexp/sort-flags': [
      '-astro/regexp/sort-flags/0/ts.astro:2',
    ],
  },
}
