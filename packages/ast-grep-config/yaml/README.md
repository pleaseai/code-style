# YAML rules

Three rules for the YAML files of a project that uses the
[fast lint mode](https://code-style.pages.dev/en/fast-lint-mode). They find mistakes
that `bun fmt` keeps and that `bun lint` does not look for:

| Rule                                                                | Reports                            |
| ------------------------------------------------------------------- | ---------------------------------- |
| [`yaml-no-duplicate-key`](./yaml-no-duplicate-key.md)               | The same key twice in one mapping  |
| [`yaml-no-empty-key`](./yaml-no-empty-key.md)                       | A pair without a key               |
| [`yaml-no-empty-sequence-entry`](./yaml-no-empty-sequence-entry.md) | An entry of a list without a value |

`please-style init --fast` adds the scan to the `lint` script. To run it by hand:

```bash
ast-grep scan -c node_modules/@pleaseai/ast-grep-config/yaml.sgconfig.yml --no-ignore hidden
```

`--no-ignore hidden` includes directories such as `.github`. Files that git ignores,
build output, and lock files are skipped.

The rules are errors, so a finding fails the scan. To turn one off, add
`--off=<rule id>`, for example `--off=yaml-no-empty-key`.

Leave this directory out of the `ruleDirs` of your own `sgconfig.yml`: its own config
file is needed to read hidden directories without doing the same for your code.
