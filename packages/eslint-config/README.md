# @pleaseai/eslint-config

English | [한국어](./README.ko.md)

[![npm](https://img.shields.io/npm/v/@pleaseai/eslint-config?color=444&label=)](https://npmjs.com/package/@pleaseai/eslint-config)

PleaseAI's shared ESLint config, built on top of [@antfu/eslint-config](https://github.com/antfu/eslint-config).

- Based on `@antfu/eslint-config` with PleaseAI defaults
- Auto fix for formatting (aimed to be used standalone **without** Prettier)
- [ESLint Flat config](https://eslint.org/docs/latest/use/configure/configuration-files-new), compose easily!
- TypeScript, JSX, Vue, JSON, YAML, Markdown, etc. Out-of-box
- Optional [React](#react), [Next.js](#nextjs), [Svelte](#svelte), [UnoCSS](#unocss), [Astro](#astro), [Solid](#solid), [Angular](#angular) support
- Optional [formatters](#formatters) support for CSS, HTML, XML, etc.
- Includes [`eslint-plugin-package-json`](#package-json-linting) configs
- Requires ESLint v10.4.0+

## PleaseAI Defaults

This config wraps `@antfu/eslint-config` with the following defaults:

| Option                     | Value                                                                                    |
| -------------------------- | ---------------------------------------------------------------------------------------- |
| Indent                     | 2 spaces                                                                                 |
| Quotes                     | Single                                                                                   |
| Semicolons                 | No                                                                                       |
| TypeScript                 | Enabled                                                                                  |
| Gitignore                  | Enabled                                                                                  |
| `lessOpinionated`          | `true`: disables `antfu/if-newline` and `antfu/curly`, enables `curly: ['error', 'all']` |
| `antfu/top-level-function` | Re-enabled: prefer `function` declarations at top level                                  |

Additionally, `test/prefer-lowercase-title` is disabled.

## Usage

### Install

```bash
bun add -D @pleaseai/eslint-config eslint
```

### Configure

Create `eslint.config.ts` (or `eslint.config.mjs`) in your project root:

```js
import pleaseai from '@pleaseai/eslint-config'

export default pleaseai()
```

### Add scripts to `package.json`

```json
{
  "scripts": {
    "lint": "eslint",
    "lint:fix": "eslint --fix"
  }
}
```

## Customization

The `pleaseai()` function accepts the same options as `antfu()`. All `@antfu/eslint-config` options are supported.

```js
import pleaseai from '@pleaseai/eslint-config'

export default pleaseai({
  // Override PleaseAI defaults
  stylistic: {
    indent: 4,
  },

  // Enable framework support
  vue: true,
  react: true,

  // Add ignores
  ignores: [
    '**/fixtures',
  ],
})
```

You can also pass additional flat configs as extra arguments:

```js
import pleaseai from '@pleaseai/eslint-config'

export default pleaseai(
  {
    // PleaseAI + antfu options
    typescript: true,
  },
  // Additional ESLint flat configs
  {
    files: ['**/*.ts'],
    rules: {
      'ts/consistent-type-definitions': ['error', 'interface'],
    },
  },
)
```

### Config Composer

The factory function `pleaseai()` returns a [`FlatConfigComposer` object from `eslint-flat-config-utils`](https://github.com/antfu/eslint-flat-config-utils#composer), so you can chain methods to compose the config even more flexibly:

```js
import pleaseai from '@pleaseai/eslint-config'

export default pleaseai()
  .prepend(
    // some flat configs before the main config
  )
  // override any named config block
  .override(
    'antfu/stylistic/rules',
    {
      rules: {
        'style/generator-star-spacing': ['error', { after: true, before: false }],
      },
    },
  )
  // rename plugin prefixes
  .renamePlugins({
    'old-prefix': 'new-prefix',
    // ...
  })
  // remove a named config block entirely
  .remove('antfu/stylistic')
```

This is the composable escape-hatch when the plain `pleaseai({ ... })` options are not granular enough.

### Rules Overrides

Use the `overrides` option in each integration:

```js
import pleaseai from '@pleaseai/eslint-config'

export default pleaseai({
  vue: {
    overrides: {
      'vue/operator-linebreak': ['error', 'before'],
    },
  },
  typescript: {
    overrides: {
      'ts/consistent-type-definitions': ['error', 'interface'],
    },
  },
})
```

### Type Aware Rules

Enable [type aware rules](https://typescript-eslint.io/linting/typed-linting/) by passing `tsconfigPath`:

```js
import pleaseai from '@pleaseai/eslint-config'

export default pleaseai({
  typescript: {
    tsconfigPath: 'tsconfig.json',
  },
})
```

### Canonical Plugin Names

Bun's built-in `bun lint` (Bun 1.5.0 or later) reads `eslint.config.*` and runs some plugins natively, but only when they are registered under their usual names and packages. `canonicalPluginNames` is an opt-in that matches them:

- typescript-eslint rules are reported as `@typescript-eslint/*` instead of `ts/*`.
- `import/*` rules still come from `eslint-plugin-import-lite`, which `bun lint` runs in JavaScript. Bun runs `import/*` natively only from [`eslint-plugin-import`](https://github.com/import-js/eslint-plugin-import), which has no release that supports ESLint 10 yet, and not from `eslint-plugin-import-x` ([oven-sh/bun#51196](https://github.com/oven-sh/bun/issues/51196)).

```js
import pleaseai from '@pleaseai/eslint-config'

export default pleaseai({
  canonicalPluginNames: true,
})
```

Measured on this repository with Bun 1.5.0, it raises the rules `bun lint --doctor` reports as native from 119 to 146. The counts change as Bun adds native rules. Apart from the names, the rules check the same code as with the option off.

Earlier releases of this option swapped in `eslint-plugin-import`. Compared with them, `import/no-duplicates` no longer treats `./b` and `./b.ts`, or `./c` and `./c?raw`, as the same module, and `import/consistent-type-specifier-style` takes import-lite's values again: `top-level`, `inline`, or `prefer-top-level` (`prefer-inline` is rejected).

Before you turn it on:

- **Update your `eslint-disable` comments.** A comment that names a `ts/*` rule is reported as an error (`Definition for rule 'ts/…' was not found`). Rule settings in your config that use `ts/*` are renamed for you.
- The other renames (`style/*`, `node/*`, `test/*`, `yaml/*`) stay as they are. Bun runs none of the `node/*` rules this config enables natively, so renaming them would only break disable comments.

See [issue #56](https://github.com/pleaseai/code-style/issues/56) and [issue #98](https://github.com/pleaseai/code-style/issues/98) for the measurements.

### Anti-slop Rules

`antislop` turns on rules from [`eslint-plugin-slop`](https://github.com/antfu/eslint-plugin-slop) and a curated subset of [`eslint-plugin-sonarjs`](https://github.com/SonarSource/SonarJS) through `@antfu/eslint-config`'s `antislop` option. Both plugins are optional peer dependencies:

```bash
bun add -D eslint-plugin-slop eslint-plugin-sonarjs
```

When you leave `antislop` unset, each plugin's rules turn on if that plugin is installed. Upgrading without the plugins changes nothing, and `please-style` installs both for new projects.

`antislop: true` requires both plugins. An object requires each plugin it turns on explicitly (`slop: true` or `slop: { ... }`; a numeric `cognitiveComplexity` turns on `sonarjs`), and a plugin it does not mention follows what is installed. An object that ends up turning on neither plugin leaves antislop off. A missing required plugin throws: `` `antislop` requires `eslint-plugin-sonarjs`. Install with `bun add -D eslint-plugin-sonarjs`, or set `antislop: false`. `` Turn off one part with `{ sonarjs: false }` or `{ slop: false }`, or everything with `false`.

```js
import pleaseai from '@pleaseai/eslint-config'

export default pleaseai({
  antislop: { cognitiveComplexity: 20 },
})
```

- `cognitiveComplexity` sets the `sonarjs/cognitive-complexity` threshold (default 15). `false` disables it.
- `slop: { cwd, inspection }` sets which changes the `slop` rules report: the whole file, uncommitted lines, or lines from recent commits. `inspection` is `'full'` (default), `'uncommitted'` or `'recent-changes'`. Keep `'full'` in CI: the other modes depend on git state (shallow clones, clean checkouts) and give different results locally and in CI.
- `slop/no-em-dash` is a warning in Markdown and MDX files and an error elsewhere. It has no autofix.
- On non-JS files (CSS, HTML, Vue, JSON, YAML, TOML, Markdown, and so on), the rule runs only where another config already parses them. Enabling `antislop` never makes ESLint lint new file types, so you get no parsing errors on CSS or HTML.

When this repository first turned antislop on, it reported 193 findings: 174 `slop/no-em-dash` (136 in Markdown), 8 `sonarjs/cognitive-complexity`, 7 `slop/prefer-jsdoc` (autofixable), 3 `slop/max-comment-length` and 1 `slop/no-trivial-functions`. They are fixed, and this repository now lints itself with antislop on. See [issue #76](https://github.com/pleaseai/code-style/issues/76) for the measurements.

### Quality Rules

`quality: true` turns on 12 `quality/*` rules from [anti-slop](https://github.com/dmmulroy/anti-slop), vendored through [`@nkzw/oxlint-config`](https://github.com/nkzw-tech/oxlint-config). They flag low-evidence typing and code patterns: a known value widened to `unknown` and asserted back, chained type assertions, `unknown` returns and type aliases, unsafe dictionary value types, `object` parameters, adjacent `filter`/`map` passes, reducer accumulator copies, `Reflect.get` / `Reflect.apply`, and conditional empty-object spreads. The option is off by default and needs no extra packages.

```js
import pleaseai from '@pleaseai/eslint-config'

export default pleaseai({
  quality: true,
  rules: {
    'quality/no-object-parameters': 'off',
  },
})
```

- Every rule is an error on JS and TS files. Code blocks in Markdown are skipped.
- `no-object-parameters` and `no-unknown-returns` are the most opinionated. Turn them off in `rules` if they do not fit your code.
- `quality/no-chained-type-assertions` reports the same code as `slop/no-chained-type-assertions` from `antislop`. If both are on, turn one off.
- None of the rules has an autofix.

When `quality: true` was first turned on, this repository reported 29 findings: 13 `no-known-value-widening`, 10 `no-array-filter-map`, 3 `no-unsafe-dictionary-type`, 2 `no-conditional-empty-object-spread` and 1 `no-unknown-returns`. A larger private monorepo (2,669 files) reports 4,396 findings in 1,172 files, 61% of them in tests. The most frequent are `no-chained-type-assertions` (1,282), `no-unsafe-dictionary-type` (1,240), `no-known-value-widening` (745) and `no-conditional-empty-object-spread` (658). That volume is why the option is off by default. The findings in this repository are fixed, and it now lints itself with `quality: true`. See [issue #77](https://github.com/pleaseai/code-style/issues/77).

### Strict Rules

`strict: true` turns on rules adopted from [cloudflare/oxlint-config](https://github.com/cloudflare/oxlint-config) that need no type information. The option is off by default.

```js
import pleaseai from '@pleaseai/eslint-config'

export default pleaseai({
  strict: true,
  rules: {
    'unicorn/prefer-set-has': 'off',
  },
})
```

- `no-promise-executor-return` reports a value returned from a Promise executor function.
- `eqeqeq` is set to `'always'` instead of antfu's `'smart'`, so `value == null` is reported too.
- `unicorn/prefer-set-has` reports an array that you only use for membership checks and could be a `Set`.
- `ts/no-confusing-non-null-assertion` reports a non-null assertion that reads like part of an equality or assignment operator, such as `a! == b`. With `canonicalPluginNames` it is `@typescript-eslint/no-confusing-non-null-assertion`.
- `import/no-self-import` reports a module that imports itself.
- Every rule is an error on JS and TS files. Code blocks in Markdown are skipped.
- A rule is skipped when its plugin is off: `ts/*` when `typescript` is `false`, `unicorn/*` when `unicorn` is `false`, and `import/no-self-import` when `imports` is `false`.
- `import/no-self-import` comes from `eslint-plugin-import-x`, with or without `canonicalPluginNames`, and `eslint-import-resolver-typescript` resolves TypeScript sources. Both are regular dependencies that the config loads only when `strict` is on. The rule catches extensionless specifiers, `.js` specifiers that point at a `.ts` file, and tsconfig `paths` aliases. The resolver finds `tsconfig.json` from the directory where you run ESLint. If any of your configs sets a resolver that import-x reads (`import-x/resolver-next`, `import-x/resolver`, `import-x/resolver-legacy` or `import-x/resolve`), the strict resolver is dropped for every file and your resolver decides how imports resolve.
- Turn a single rule off in `rules`, as in the example above. Your `rules` and your own configs win over `strict`.
- `eqeqeq` has no autofix for `== null`. Rewrite it by hand as `x === null || x === undefined`, or as a single check when only one of the two can reach it.

When `strict: true` was first turned on, this repository reported 88 findings in 18 files: 86 `eqeqeq` (mostly `== null` and `!= null`) and 2 `unicorn/prefer-set-has`. The other rules reported nothing. The findings are fixed, and this repository now lints itself with `strict: true`. See [issue #96](https://github.com/pleaseai/code-style/issues/96).

## Optional Configs

### React

```js
import pleaseai from '@pleaseai/eslint-config'

export default pleaseai({
  react: true,
})
```

```bash
bun add -D @eslint-react/eslint-plugin eslint-plugin-react-refresh
```

### Next.js

```js
import pleaseai from '@pleaseai/eslint-config'

export default pleaseai({
  nextjs: true,
})
```

```bash
bun add -D @next/eslint-plugin-next
```

### Vue

Vue support is auto-detected. You can also explicitly enable it:

```js
import pleaseai from '@pleaseai/eslint-config'

export default pleaseai({
  vue: true,
})
```

### Svelte

```js
import pleaseai from '@pleaseai/eslint-config'

export default pleaseai({
  svelte: true,
})
```

```bash
bun add -D eslint-plugin-svelte
```

### Astro

```js
import pleaseai from '@pleaseai/eslint-config'

export default pleaseai({
  astro: true,
})
```

```bash
bun add -D eslint-plugin-astro
```

### Solid

```js
import pleaseai from '@pleaseai/eslint-config'

export default pleaseai({
  solid: true,
})
```

```bash
bun add -D eslint-plugin-solid
```

### UnoCSS

```js
import pleaseai from '@pleaseai/eslint-config'

export default pleaseai({
  unocss: true,
})
```

```bash
bun add -D @unocss/eslint-plugin
```

### Angular

```js
import pleaseai from '@pleaseai/eslint-config'

export default pleaseai({
  angular: true,
})
```

```bash
bun add -D @angular-eslint/eslint-plugin @angular-eslint/eslint-plugin-template @angular-eslint/template-parser
```

### Optional Rules: `command`

`@antfu/eslint-config` ships with [`eslint-plugin-command`](https://github.com/antfu/eslint-plugin-command), which `@pleaseai/eslint-config` inherits. It is **not** a typical lint rule: it's an on-demand micro-codemod that triggers on specific triple-slash comments.

A few built-in triggers:

- `/// to-function`: converts an arrow function to a `function` declaration
- `/// to-arrow`: converts a `function` declaration to an arrow function
- `/// to-for-each`: converts a `for`-loop to `.forEach()`
- `/// to-for-of`: converts a `.forEach()` to a `for-of`
- `/// keep-sorted`: sorts the next object/array/interface
- …see the [plugin docs](https://github.com/antfu/eslint-plugin-command#built-in-commands) for the full list

Place the trigger one line above the code you want to transform:

<!-- eslint-skip -->

```ts
/// to-function
const foo = async (msg: string): Promise<void> => {
  console.log(msg)
}
```

On the next `eslint --fix` (or auto-fix-on-save) it becomes:

```ts
async function foo(msg: string): Promise<void> {
  console.log(msg)
}
```

Most triggers are one-off: the transformation removes the comment. `/// keep-sorted` keeps its comment, so every later `eslint --fix` sorts the code again.

### Formatters

Use external formatters for files that ESLint cannot handle yet (`.css`, `.html`, etc):

```js
import pleaseai from '@pleaseai/eslint-config'

export default pleaseai({
  formatters: {
    css: true,
    html: true,
    markdown: 'prettier',
  },
})
```

```bash
bun add -D eslint-plugin-format
```

#### Markdown with `bun fmt`

`markdown: 'bun'` formats `.md` and `.mdx` files with [`bun fmt`](https://bun.com/docs/format) through the `pleaseai/bun-fmt` rule, so `eslint --fix` and fix on save apply it. It needs Bun 1.4.4 or later, either a release or a canary newer than 1.4.4 (debug builds and canaries of 1.4.4 or earlier are rejected): the Bun that runs ESLint, such as `bun lint`, or the one on `PATH` when ESLint runs on Node. No extra package is needed; `eslint-plugin-format` is only needed when another formatter is on.

```js
import pleaseai from '@pleaseai/eslint-config'

export default pleaseai({
  formatters: {
    markdown: 'bun',
  },
})
```

- Code blocks and MDX JSX are not formatted. The existing ESLint rules keep linting code blocks in `.md` files, but code and JSX in `.mdx` files are neither formatted nor linted.
- `bun fmt` reads the `[fmt]` section of `bunfig.toml` in ESLint's working directory, for example `printWidth`, `proseWrap` or `ignorePatterns`. A project `fmt` script does not run in its place.
- It cannot be combined with `slidev`, which formats Slidev decks with Prettier and needs `markdown: 'prettier'`.
- ESLint's `--cache` does not track `bunfig.toml`. Delete `.eslintcache` after changing its `[fmt]` section.

```toml
[fmt]
proseWrap = "always"
printWidth = 100
```

## Package JSON Linting

This package also exports `eslint-plugin-package-json` configs:

```js
import { recommended, stylistic } from '@pleaseai/eslint-config/package-json'
```

- `recommended`: `eslint-plugin-package-json` recommended-publishable config
- `stylistic`: `eslint-plugin-package-json` stylistic config

## IDE Support (auto fix on save)

### VS Code

Install [VS Code ESLint extension](https://marketplace.visualstudio.com/items?itemName=dbaeumer.vscode-eslint) and add the following to `.vscode/settings.json`:

```jsonc
{
  // Disable the default formatter, use eslint instead
  "prettier.enable": false,
  "editor.formatOnSave": false,

  // Auto fix
  "editor.codeActionsOnSave": {
    "source.fixAll.eslint": "explicit",
    "source.organizeImports": "never"
  },

  // Silent the stylistic rules in your IDE, but still auto fix them
  "eslint.rules.customizations": [
    { "rule": "style/*", "severity": "off", "fixable": true },
    { "rule": "format/*", "severity": "off", "fixable": true },
    { "rule": "*-indent", "severity": "off", "fixable": true },
    { "rule": "*-spacing", "severity": "off", "fixable": true },
    { "rule": "*-spaces", "severity": "off", "fixable": true },
    { "rule": "*-order", "severity": "off", "fixable": true },
    { "rule": "*-dangle", "severity": "off", "fixable": true },
    { "rule": "*-newline", "severity": "off", "fixable": true },
    { "rule": "*quotes", "severity": "off", "fixable": true },
    { "rule": "*semi", "severity": "off", "fixable": true }
  ],

  // Enable eslint for all supported languages
  "eslint.validate": [
    "javascript",
    "javascriptreact",
    "typescript",
    "typescriptreact",
    "vue",
    "html",
    "markdown",
    "json",
    "jsonc",
    "yaml",
    "toml",
    "xml",
    "gql",
    "graphql",
    "astro",
    "svelte",
    "css",
    "less",
    "scss",
    "pcss",
    "postcss"
  ]
}
```

### Neovim

A few ways to get format-on-save in Neovim:

- **`nvim-lspconfig`** exposes an `EslintFixAll` command. Create an autocmd that runs it on `BufWritePre`:

  ```lua
  lspconfig.eslint.setup({
    on_attach = function(client, bufnr)
      vim.api.nvim_create_autocmd('BufWritePre', {
        buffer = bufnr,
        command = 'EslintFixAll',
      })
    end,
  })
  ```

- [`conform.nvim`](https://github.com/stevearc/conform.nvim)
- [`none-ls.nvim`](https://github.com/nvimtools/none-ls.nvim)
- [`nvim-lint`](https://github.com/mfussenegger/nvim-lint)

### Editor Specific Disables

When ESLint runs inside a code editor, a handful of rules are **disabled for auto-fix** so the editor doesn't aggressively rewrite code you're still typing:

- [`prefer-const`](https://eslint.org/docs/rules/prefer-const)
- [`test/no-focused-tests`](https://github.com/vitest-dev/eslint-plugin-vitest/blob/main/docs/rules/no-focused-tests.md)
- [`unused-imports/no-unused-imports`](https://www.npmjs.com/package/eslint-plugin-unused-imports)
- `pnpm/json-enforce-catalog`
- `pnpm/json-prefer-workspace-settings`
- `pnpm/json-valid-catalog`

> Since `@antfu/eslint-config` v3.16.0 these rules are not disabled; they're made **non-fixable** in editor mode. They still report, just without a quick-fix action.

Motivation: an unused import you just pasted shouldn't vanish the moment your editor auto-saves. The rules still apply when you run `eslint` in the terminal or through [Lint Staged](#lint-staged). If you prefer the uniform behaviour across editor and CLI, opt out:

```js
import pleaseai from '@pleaseai/eslint-config'

export default pleaseai({
  isInEditor: false,
})
```

### Lint Staged

```json
{
  "simple-git-hooks": {
    "pre-commit": "bun lint-staged"
  },
  "lint-staged": {
    "*": "eslint --fix"
  }
}
```

```bash
bun add -D lint-staged simple-git-hooks
npx simple-git-hooks
```

## View Enabled Rules

Use [@eslint/config-inspector](https://github.com/eslint/config-inspector) to visualize what rules are enabled:

```bash
npx @eslint/config-inspector
```

## Plugins Renaming

This config inherits `@antfu/eslint-config`'s plugin renaming for a consistent DX:

| New Prefix | Original Prefix        | Source Plugin                                                                              |
| ---------- | ---------------------- | ------------------------------------------------------------------------------------------ |
| `import/*` | `import-lite/*`        | [eslint-plugin-import-lite](https://github.com/9romise/eslint-plugin-import-lite)          |
| `node/*`   | `n/*`                  | [eslint-plugin-n](https://github.com/eslint-community/eslint-plugin-n)                     |
| `yaml/*`   | `yml/*`                | [eslint-plugin-yml](https://github.com/ota-meshi/eslint-plugin-yml)                        |
| `ts/*`     | `@typescript-eslint/*` | [@typescript-eslint/eslint-plugin](https://github.com/typescript-eslint/typescript-eslint) |
| `style/*`  | `@stylistic/*`         | [@stylistic/eslint-plugin](https://github.com/eslint-stylistic/eslint-stylistic)           |
| `test/*`   | `vitest/*`             | [@vitest/eslint-plugin](https://github.com/vitest-dev/eslint-plugin-vitest)                |

With [`canonicalPluginNames`](#canonical-plugin-names), typescript-eslint keeps `@typescript-eslint/*`.

## Versioning Policy

`@pleaseai/eslint-config` follows [Semantic Versioning](https://semver.org/), but because it's an opinionated style preset with many moving parts, **rule changes are not treated as breaking changes**. The tables below match the policy inherited from `@antfu/eslint-config`.

### Considered breaking

- Node.js version requirement changes
- Large refactors that may break downstream configs
- Major plugin upgrades that may break existing rules
- Changes that likely affect most codebases

### Considered non-breaking

- Enabling/disabling individual rules or plugins (even if stricter)
- Changing rule options
- Dependency version bumps

If a rule tightening breaks your lint, pin to a previous minor version and open an issue so we can discuss the trade-off.

### Upgrading to `@antfu/eslint-config` 11

After 0.3.0, this config uses `@antfu/eslint-config` 11, which replaces `test/no-only-tests` with `test/no-focused-tests`. Rename it in your code and config:

- An `eslint-disable` comment with the old name no longer works, and ESLint reports it as an error: `Definition for rule 'test/no-only-tests' was not found`.
- An entry that turns the old name on in `rules` makes ESLint stop with an error.

If you forced `@eslint/markdown` 9 with `overrides`, or turned on `markdown/table-column-count` yourself, you can remove both.

## FAQ

### Prettier?

This config uses ESLint for both linting and formatting, so Prettier is not needed. See [Why I don't use Prettier](https://antfu.me/posts/why-not-prettier) by Anthony Fu.

If you need to format files that ESLint cannot handle yet (`.css`, `.html`, etc.), use the [formatters](#formatters) option instead.

### How to format CSS?

You can opt-in to the [`formatters`](#formatters) feature to format your CSS. Note that it only does formatting, not linting. If you want proper linting support, give [`stylelint`](https://stylelint.io/) a try.

### Top-level function style?

PleaseAI re-enables `antfu/top-level-function` on top of `lessOpinionated: true`, so top-level functions should use a `function` declaration rather than an arrow assigned to a `const`:

```ts
// ✓ preferred
export function greet(name: string) {
  return `Hello, ${name}`
}

// ✗ flagged
export const greet = (name: string) => `Hello, ${name}`
```

Arrow functions are still fine inside function bodies, as callbacks, or for inline JSX handlers; the rule only targets top-level declarations. If you disagree with this choice, override it:

```ts
import pleaseai from '@pleaseai/eslint-config'

export default pleaseai({
  rules: {
    'antfu/top-level-function': 'off',
  },
})
```

### Curly braces style?

PleaseAI defaults to `lessOpinionated: true`, which enforces `curly: ['error', 'all']`, always requiring braces around control flow bodies:

```js
// PleaseAI style: always requires braces
function example() {
  if (foo) {
    return true
  }
}
```

The antfu default (`lessOpinionated: false`) allows brace-less single-line `if` with a newline, but PleaseAI enforces `curly: ['error', 'all']`.

Note: `antfu/top-level-function` is re-enabled, so top-level `function` declarations are still preferred over arrow functions.

## Re-exports

All exports from `@antfu/eslint-config` are re-exported, so you can import fine-grained configs directly:

```js
import { combine, javascript, typescript, vue } from '@pleaseai/eslint-config'
```

## References

This config builds on the first five projects below. The last one is listed for reference only; no rules come from it yet.

| Project                                      | License    | Used as                                                             |
| -------------------------------------------- | ---------- | ------------------------------------------------------------------- |
| [`antfu/eslint-config`][ref-antfu]           | MIT        | Base preset, wrapped by `pleaseai()`                                |
| [`antfu/eslint-plugin-slop`][ref-slop]       | MIT        | `slop/*` rules behind the `antislop` option                         |
| [`SonarSource/SonarJS`][ref-sonarjs]         | LGPL-3.0   | Curated `sonarjs/*` subset behind the `antislop` option             |
| [`nkzw-tech/oxlint-config`][ref-nkzw]        | MIT        | Source of the vendored `quality/*` rules                            |
| [`dmmulroy/anti-slop`][ref-anti-slop]        | MIT        | Origin of the `quality/*` rules                                     |
| [`cloudflare/oxlint-config`][ref-cloudflare] | Apache-2.0 | Reference only: Cloudflare's shared Oxlint rules for JS/TS projects |

[ref-antfu]: https://github.com/antfu/eslint-config
[ref-slop]: https://github.com/antfu/eslint-plugin-slop
[ref-sonarjs]: https://github.com/SonarSource/SonarJS
[ref-nkzw]: https://github.com/nkzw-tech/oxlint-config
[ref-anti-slop]: https://github.com/dmmulroy/anti-slop
[ref-cloudflare]: https://github.com/cloudflare/oxlint-config

## License

[MIT](./LICENSE)
