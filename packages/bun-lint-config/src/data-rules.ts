/**
 * What takes over a rule for JSON, YAML, TOML, or Markdown files in the fast lint mode:
 * - `formatter`: `bun fmt` corrects what the rule reports, or rejects the file
 * - `check`: data.config.mjs or the YAML rules of `@pleaseai/ast-grep-config` report it
 * - `lost`: nothing does
 */
type DataRule = 'formatter' | 'check' | { lost: string }

const VUE_BLOCK: DataRule = { lost: 'No tool of the mode reads custom blocks of Vue files' }
const NO_TOML_CHECK = 'No tool of the mode checks TOML files'

/** Each rule that the ESLint config turns on for data files. */
export const DATA_RULES = {
  'jsonc/array-bracket-spacing': 'formatter',
  'jsonc/comma-dangle': 'formatter',
  'jsonc/comma-style': 'formatter',
  'jsonc/indent': 'formatter',
  'jsonc/key-spacing': 'formatter',
  'jsonc/no-bigint-literals': 'formatter',
  'jsonc/no-binary-expression': 'formatter',
  'jsonc/no-binary-numeric-literals': 'check',
  'jsonc/no-dupe-keys': 'check',
  'jsonc/no-escape-sequence-in-identifier': 'formatter',
  'jsonc/no-floating-decimal': 'formatter',
  'jsonc/no-hexadecimal-numeric-literals': 'check',
  'jsonc/no-infinity': 'check',
  'jsonc/no-multi-str': 'check',
  'jsonc/no-nan': 'check',
  'jsonc/no-number-props': 'formatter',
  'jsonc/no-numeric-separators': 'check',
  'jsonc/no-octal': 'check',
  'jsonc/no-octal-escape': 'check',
  'jsonc/no-octal-numeric-literals': 'check',
  'jsonc/no-parenthesized': 'formatter',
  'jsonc/no-plus-sign': 'check',
  'jsonc/no-regexp-literals': 'formatter',
  'jsonc/no-sparse-arrays': 'check',
  'jsonc/no-template-literals': 'check',
  'jsonc/no-undefined-value': 'check',
  'jsonc/no-unicode-codepoint-escapes': 'check',
  'jsonc/no-useless-escape': 'check',
  'jsonc/object-curly-newline': 'formatter',
  'jsonc/object-curly-spacing': 'formatter',
  'jsonc/object-property-newline': 'formatter',
  'jsonc/quote-props': 'formatter',
  'jsonc/quotes': 'formatter',
  'jsonc/sort-array-values': { lost: 'It sorts `files` in package.json, and `bun fmt` keeps the order of arrays' },
  'jsonc/sort-keys': { lost: '`bun fmt` sorts the keys of package.json, in its own order, but not those of tsconfig.json' },
  'jsonc/space-unary-ops': 'formatter',
  'jsonc/valid-json-number': 'formatter',
  'jsonc/vue-custom-block/no-parsing-error': VUE_BLOCK,

  'yaml/block-mapping': 'formatter',
  'yaml/block-mapping-question-indicator-newline': 'formatter',
  'yaml/block-sequence': 'formatter',
  'yaml/block-sequence-hyphen-indicator-newline': 'formatter',
  'yaml/flow-mapping-curly-newline': 'formatter',
  'yaml/flow-mapping-curly-spacing': { lost: 'Style only: the rule wants no spaces inside braces, and `bun fmt` adds them' },
  'yaml/flow-sequence-bracket-newline': 'formatter',
  'yaml/flow-sequence-bracket-spacing': 'formatter',
  'yaml/indent': 'formatter',
  'yaml/key-spacing': 'formatter',
  'yaml/no-empty-key': 'check',
  'yaml/no-empty-sequence-entry': 'check',
  'yaml/no-irregular-whitespace': { lost: 'Rare, and the parser reads such a character as a part of the value' },
  'yaml/no-multiple-empty-lines': 'formatter',
  'yaml/no-tab-indent': 'formatter',
  'yaml/plain-scalar': { lost: 'Style only: `bun fmt` keeps quotes that a value does not need' },
  'yaml/quotes': 'formatter',
  'yaml/spaced-comment': { lost: 'Style only: `bun fmt` keeps a comment as it is' },
  'yaml/vue-custom-block/no-parsing-error': VUE_BLOCK,

  'toml/array-bracket-newline': 'formatter',
  'toml/array-bracket-spacing': { lost: 'Style only: the rule wants spaces inside brackets, and `bun fmt` removes them' },
  'toml/array-element-newline': { lost: 'Style only: `bun fmt` breaks arrays by line width' },
  'toml/comma-style': 'formatter',
  'toml/indent': 'formatter',
  'toml/inline-table-curly-spacing': 'formatter',
  'toml/key-spacing': 'formatter',
  'toml/keys-order': { lost: NO_TOML_CHECK },
  'toml/no-space-dots': 'formatter',
  'toml/no-unreadable-number-separator': { lost: NO_TOML_CHECK },
  'toml/padding-line-between-pairs': { lost: 'Style only: `bun fmt` keeps blank lines' },
  'toml/padding-line-between-tables': { lost: 'Style only: `bun fmt` adds no blank line between tables' },
  'toml/precision-of-fractional-seconds': { lost: NO_TOML_CHECK },
  'toml/precision-of-integer': { lost: NO_TOML_CHECK },
  'toml/quoted-keys': { lost: 'Style only: `bun fmt` keeps quotes that a key does not need' },
  'toml/spaced-comment': { lost: 'Style only: `bun fmt` keeps a comment as it is' },
  'toml/table-bracket-spacing': 'formatter',
  'toml/tables-order': { lost: NO_TOML_CHECK },
  'toml/vue-custom-block/no-parsing-error': VUE_BLOCK,

  'markdown/heading-increment': 'check',
  'markdown/no-duplicate-definitions': 'check',
  'markdown/no-empty-definitions': 'check',
  'markdown/no-empty-images': 'check',
  'markdown/no-empty-links': 'check',
  'markdown/no-invalid-label-refs': 'check',
  'markdown/no-missing-atx-heading-space': 'check',
  'markdown/no-missing-link-fragments': 'check',
  'markdown/no-multiple-h1': 'check',
  'markdown/no-reference-like-urls': 'check',
  'markdown/no-reversed-media-syntax': 'check',
  'markdown/no-space-in-emphasis': 'check',
  'markdown/no-unused-definitions': 'check',
  'markdown/require-alt-text': 'check',
  'markdown/table-column-count': 'check',
} satisfies Record<string, DataRule>

export function groupOf(id: string): 'formatter' | 'check' | 'lost' | undefined {
  const rule = Object.hasOwn(DATA_RULES, id) ? DATA_RULES[id as keyof typeof DATA_RULES] : undefined
  return typeof rule === 'object' ? 'lost' : rule
}

/** Sample paths for the data file rules of the ESLint config; they do not have to exist. */
export const DATA_PATHS = ['package.json', 'tsconfig.json', 'a.json', 'a.jsonc', 'a.json5', '.vscode/settings.json', 'a.yml', '.github/workflows/ci.yml', 'pnpm-workspace.yaml', 'a.toml', 'README.md']
