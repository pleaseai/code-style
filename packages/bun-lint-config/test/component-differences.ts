import type { ComponentType } from '../src/component-rules'

/**
 * The problems that only one of the two linters reports for the rules in `KNOWN_COMPONENT_DIFFERENCES`, on the cases
 * of `component-parity.test.ts`, as `-` (only ESLint) and `+` (only `bun lint`), then the file and its lines.
 */
export const EXPECTED_DIFFERENCES: Record<ComponentType, Record<string, string[]>> = {
  vue: {
    '@eslint-community/eslint-comments/no-aggregating-enable': [
      '+vue/@eslint-community/eslint-comments/no-aggregating-enable/0/ts.vue:4',
      '-vue/@eslint-community/eslint-comments/no-aggregating-enable/0/ts.vue:5',
    ],
    '@eslint-community/eslint-comments/no-unlimited-disable': [
      '+vue/@eslint-community/eslint-comments/no-unlimited-disable/0/ts.vue:1',
      '-vue/@eslint-community/eslint-comments/no-unlimited-disable/0/ts.vue:3',
      '-vue/@eslint-community/eslint-comments/no-unlimited-disable/1/ts.vue:2',
    ],
    '@typescript-eslint/no-redeclare': [
      '+vue/@typescript-eslint/no-unsafe-declaration-merging/ts.vue:2,5',
      '-vue/two-scripts/redeclare/ts.vue:6',
    ],
    'command/command': [
      '+vue/command/command/0/ts.vue:2',
      '-vue/command/command/0/ts.vue:3',
      '-vue/command/command/1/ts.vue:3',
    ],
    'import/first': [
      '-vue/import/first/two-scripts.vue:6',
    ],
    'import/newline-after-import': [
      '+vue/import/newline-after-import/js.vue:2',
      '+vue/import/newline-after-import/ts.vue:2',
      '-vue/import/newline-after-import/js.vue:4',
      '-vue/import/newline-after-import/ts.vue:4',
    ],
    'no-control-regex': [
      '-vue/regexp/control-character-escape/0/ts.vue:4',
    ],
    'no-irregular-whitespace': [
      '-vue/regexp/no-invisible-character/0/ts.vue:2',
      '-vue/regexp/no-invisible-character/0/ts.vue:3',
    ],
    'no-lone-blocks': [
      '+vue/no-empty/js.vue:3',
      '+vue/no-empty/ts.vue:3',
    ],
    'no-new-wrappers': [
      '+vue/no-new-native-nonconstructor/js.vue:2',
      '+vue/no-new-native-nonconstructor/ts.vue:2',
      '+vue/two-scripts/imported-global/ts.vue:9',
    ],
    'no-useless-catch': [
      '+vue/no-useless-catch/js.vue:6,7',
      '+vue/no-useless-catch/ts.vue:6,7',
      '-vue/no-useless-catch/js.vue:3',
      '-vue/no-useless-catch/ts.vue:3',
    ],
    'prefer-object-has-own': [
      '-vue/no-prototype-builtins/js.vue:3',
      '-vue/no-prototype-builtins/ts.vue:3',
    ],
    'prefer-template': [
      '-vue/prefer-template/js.vue:4',
      '-vue/prefer-template/ts.vue:4',
    ],
    'regexp/no-legacy-features': [
      '+vue/regexp/no-legacy-features/1/ts.vue:3',
    ],
    'regexp/no-missing-g-flag': [
      '+vue/regexp/no-missing-g-flag/1/ts.vue:4',
      '-vue/two-scripts/pattern-flag/ts.vue:6',
    ],
    'regexp/sort-flags': [
      '-vue/regexp/sort-flags/0/ts.vue:2',
    ],
    'vars-on-top': [
      '-vue/two-scripts/var-after-code/ts.vue:8',
    ],
    '@eslint-community/eslint-comments/no-duplicate-disable': [
      '-vue/two-scripts/duplicate-disable/ts.vue:7',
    ],
    '@eslint-community/eslint-comments/no-unused-enable': [
      '+vue/two-scripts/enable/ts.vue:7',
    ],
    'no-unmodified-loop-condition': [
      '-vue/two-scripts/loop-condition/ts.vue:10',
    ],
    'regexp/no-invalid-regexp': [
      '-vue/two-scripts/pattern-source/ts.vue:6',
    ],
    'no-alert': [
      '+vue/two-scripts/imported-global/ts.vue:6',
    ],
    'no-extend-native': [
      '+vue/two-scripts/imported-global/ts.vue:7',
    ],
    'no-new-func': [
      '+vue/two-scripts/imported-global/ts.vue:9,9',
    ],
    'prefer-exponentiation-operator': [
      '+vue/two-scripts/imported-global/ts.vue:9',
    ],
    '@typescript-eslint/prefer-promise-reject-errors': [
      '+vue/two-scripts/imported-global/ts.vue:9',
    ],
    'prefer-regex-literals': [
      '+vue/two-scripts/imported-global/ts.vue:9',
    ],
    'symbol-description': [
      '+vue/two-scripts/imported-global/ts.vue:9',
    ],
    'no-global-assign': [
      '+vue/two-scripts/declared-global/ts.vue:7',
    ],
    'no-restricted-globals': [
      '+vue/two-scripts/declared-global/ts.vue:8',
    ],
    'import/no-duplicates': [
      '-vue/two-scripts/duplicate-import/ts.vue:2',
      '-vue/two-scripts/duplicate-import/ts.vue:6',
    ],
    '@typescript-eslint/no-unsafe-declaration-merging': [
      '-vue/two-scripts/merged-declaration/ts.vue:2',
    ],
    '@typescript-eslint/no-require-imports': [
      '+vue/two-scripts/imported-global/ts.vue:9',
    ],
    '@typescript-eslint/no-unsafe-function-type': [
      '+vue/two-scripts/declared-type/ts.vue:7',
    ],
    '@typescript-eslint/no-wrapper-object-types': [
      '+vue/two-scripts/declared-type/ts.vue:8',
    ],
  },
  svelte: {
    '@eslint-community/eslint-comments/no-aggregating-enable': [
      '+svelte/@eslint-community/eslint-comments/no-aggregating-enable/0/ts.svelte:4',
      '-svelte/@eslint-community/eslint-comments/no-aggregating-enable/0/ts.svelte:5',
    ],
    '@eslint-community/eslint-comments/no-unlimited-disable': [
      '+svelte/@eslint-community/eslint-comments/no-unlimited-disable/0/ts.svelte:1',
      '-svelte/@eslint-community/eslint-comments/no-unlimited-disable/0/ts.svelte:3',
      '-svelte/@eslint-community/eslint-comments/no-unlimited-disable/1/ts.svelte:2',
    ],
    '@typescript-eslint/no-redeclare': [
      '+svelte/@typescript-eslint/no-redeclare/js.svelte:2,3',
      '+svelte/@typescript-eslint/no-redeclare/ts.svelte:2,3',
      '+svelte/@typescript-eslint/no-unsafe-declaration-merging/ts.svelte:2,5',
    ],
    'antfu/top-level-function': [
      '+svelte/sonarjs/no-use-of-empty-return-value/1/ts.svelte:2',
    ],
    'command/command': [
      '+svelte/command/command/0/ts.svelte:2',
      '-svelte/command/command/0/ts.svelte:3',
      '-svelte/command/command/1/ts.svelte:3',
    ],
    'import/first': [
      '+svelte/import/first/js.svelte:3',
      '+svelte/import/first/ts.svelte:3',
    ],
    'import/newline-after-import': [
      '+svelte/import/newline-after-import/js.svelte:2',
      '+svelte/import/newline-after-import/ts.svelte:2',
      '-svelte/import/newline-after-import/js.svelte:4',
      '-svelte/import/newline-after-import/ts.svelte:4',
    ],
    'no-control-regex': [
      '-svelte/regexp/control-character-escape/0/ts.svelte:4',
    ],
    'no-irregular-whitespace': [
      '-svelte/regexp/no-invisible-character/0/ts.svelte:2',
      '-svelte/regexp/no-invisible-character/0/ts.svelte:3',
    ],
    'no-lone-blocks': [
      '+svelte/no-empty/js.svelte:3',
      '+svelte/no-empty/ts.svelte:3',
    ],
    'no-new-wrappers': [
      '+svelte/no-new-native-nonconstructor/js.svelte:2',
      '+svelte/no-new-native-nonconstructor/ts.svelte:2',
      '+svelte/two-scripts/imported-global/ts.svelte:9',
    ],
    'no-this-before-super': [
      '+svelte/no-this-before-super/js.svelte:3',
      '+svelte/no-this-before-super/ts.svelte:3',
      '-svelte/no-this-before-super/js.svelte:4',
      '-svelte/no-this-before-super/ts.svelte:4',
    ],
    'no-useless-catch': [
      '+svelte/no-useless-catch/js.svelte:6,7',
      '+svelte/no-useless-catch/ts.svelte:6,7',
      '-svelte/no-useless-catch/js.svelte:3',
      '-svelte/no-useless-catch/ts.svelte:3',
    ],
    'prefer-object-has-own': [
      '-svelte/no-prototype-builtins/js.svelte:3',
      '-svelte/no-prototype-builtins/ts.svelte:3',
    ],
    'prefer-template': [
      '-svelte/prefer-template/js.svelte:4',
      '-svelte/prefer-template/ts.svelte:4',
    ],
    'regexp/no-legacy-features': [
      '+svelte/regexp/no-legacy-features/1/ts.svelte:3',
    ],
    'regexp/no-missing-g-flag': [
      '+svelte/regexp/no-missing-g-flag/1/ts.svelte:4',
      '-svelte/two-scripts/pattern-flag/ts.svelte:6',
    ],
    'regexp/sort-flags': [
      '-svelte/regexp/sort-flags/0/ts.svelte:2',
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
    '@eslint-community/eslint-comments/no-duplicate-disable': [
      '-svelte/two-scripts/duplicate-disable/ts.svelte:7',
    ],
    '@eslint-community/eslint-comments/no-unused-enable': [
      '+svelte/two-scripts/enable/ts.svelte:7',
    ],
    'no-unmodified-loop-condition': [
      '-svelte/two-scripts/loop-condition/ts.svelte:10',
    ],
    'regexp/no-invalid-regexp': [
      '-svelte/two-scripts/pattern-source/ts.svelte:6',
    ],
    'no-alert': [
      '+svelte/two-scripts/imported-global/ts.svelte:6',
    ],
    'no-extend-native': [
      '+svelte/two-scripts/imported-global/ts.svelte:7',
    ],
    'no-new-func': [
      '+svelte/two-scripts/imported-global/ts.svelte:9,9',
    ],
    'prefer-exponentiation-operator': [
      '+svelte/two-scripts/imported-global/ts.svelte:9',
    ],
    '@typescript-eslint/prefer-promise-reject-errors': [
      '+svelte/two-scripts/imported-global/ts.svelte:9',
    ],
    'prefer-regex-literals': [
      '+svelte/two-scripts/imported-global/ts.svelte:9',
    ],
    'symbol-description': [
      '+svelte/two-scripts/imported-global/ts.svelte:9',
    ],
    'no-global-assign': [
      '+svelte/two-scripts/declared-global/ts.svelte:7',
    ],
    'no-restricted-globals': [
      '+svelte/two-scripts/declared-global/ts.svelte:8',
    ],
    '@typescript-eslint/no-array-constructor': [
      '+svelte/two-scripts/imported-global/ts.svelte:9',
    ],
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
    'no-new-wrappers': [
      '+astro/no-new-native-nonconstructor/ts.astro:2',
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
