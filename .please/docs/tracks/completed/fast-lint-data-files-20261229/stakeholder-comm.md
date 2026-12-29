## Acknowledgment

Hello, and thank you for the request. This is how we understand it.

**Your request**: The fast lint mode does not check JSON, YAML, TOML, and Markdown files. You asked which of the missing checks matter and how to bring them back.
**Current status**: We confirmed the gap. The formatter fixes the layout of these files, but a duplicate key or a broken link passes unnoticed.
**Impact**: Projects that use the fast lint mode lose these checks when they move from ESLint. Projects that use the ESLint setup are not affected.
**Next steps**: We plan to check JSON, Markdown, and YAML files in every fast mode project without further packages to install. TOML files will only be formatted, because the tools of the fast mode cannot check them. We will list every check that the mode does not replace, with the reason.

If we misunderstood something, please let us know. Thank you.

## Resolution

Hello. The work on your request to check JSON, Markdown, and YAML files in the fast lint mode ([#139](https://github.com/pleaseai/code-style/issues/139)) is finished and in review.

**What the problem was**: the fast lint mode corrected the layout of these files but did not check their content. A duplicate key or a broken link passed without a message.

**What we changed**: in a project that uses the fast lint mode, `bun run lint` now also checks these files, and you do not have to install further packages:

- JSON: duplicate keys, and in `.json` and `.jsonc` files also values that are not valid JSON
- Markdown: the 15 rules of the ESLint setup, such as links to a heading that does not exist
- YAML: duplicate keys, empty keys, and empty list entries

`bun run format` now also sorts the keys of `package.json`.

**How to check it**: after the release, upgrade `@pleaseai/code-style`, `@pleaseai/bun-lint-config`, and `@pleaseai/ast-grep-config`, and run `please-style init --fast` again. Then run `bun run format` once. `please-style doctor` tells you if your `lint` script does not have the new checks yet.

**What is not checked**: TOML files are only formatted. Some less important rules of the ESLint setup have no replacement. The guide explains this in English and Korean, and it says how to turn off a check.

**Release status**: PR #150 is in review. The change will be in the first release after it is merged.

If you find another problem, please let us know on the issue. Thank you.
