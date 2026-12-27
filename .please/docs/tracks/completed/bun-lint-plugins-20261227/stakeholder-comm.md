## Resolution report

Hello. The opt-in plugin mode for the fast lint setup ([#136](https://github.com/pleaseai/code-style/issues/136)) is finished and is now in review.

**What was missing**: the fast lint mode dropped 129 of the 359 JavaScript and TypeScript rules in our ESLint config, and there was no way to turn them back on. The rules of the `strict` option were not available either.

**What we changed**: `please-style init --fast --plugins` now adds 122 of the 129 rules. `bun lint` runs them from the original ESLint plugins, without an ESLint config. The interactive `init` asks about them after you choose the fast mode. The strict rules come as a separate file, `strict.toml`, that you copy into `bunfig.toml`. If you use neither, the fast mode works as before.

**How to check it**: run `please-style init --fast --plugins` in a project without ESLint and Prettier, then `bun run lint:fix` and `bun run format`. After that, add a regular expression such as `/[0-9]/` to a file: `bun run lint` reports `regexp/prefer-d`. `please-style doctor` says whether the plugin rules are on and names missing packages.

**What it costs**: on GitHub's Linux runners, `bun lint` took 1.3 to 2.8 seconds with the plugin rules on the two projects we measured, and less than 0.1 seconds without them. ESLint took 5.9 to 14.7 seconds on the same files. The plugin rules also install 15 development packages, including `eslint`, which some plugins need to load.

**Known limits**:

- TypeScript has to be at least 5.0 and below 6.1. With another version, `init` warns, or stops in an npm project that still needs plugin packages.
- Some rules have another name in disable comments, for example `jsdoc-js/*` instead of `jsdoc/*`. The docs page lists them.
- Of the seven rules that stay out, only `sonarjs/no-commented-code` is a real gap. Checks on JSON, YAML, TOML, Markdown, Vue, Svelte, and Astro files still need ESLint.
- We tested on macOS and Linux, not on Windows.

**Release status**: pull request [#137](https://github.com/pleaseai/code-style/pull/137) is still open. The mode will be in the first package release after it is merged.

If something does not work as described, please let us know on the issue.
