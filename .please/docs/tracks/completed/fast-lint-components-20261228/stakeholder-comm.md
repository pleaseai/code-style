## Acknowledgment

Hello. We received the request to check Vue, Svelte, and Astro files in the fast lint mode ([#142](https://github.com/pleaseai/code-style/issues/142)). This is how we understand it.

**What was requested**: a project set up with `please-style init --fast` should also lint the scripts in its `.vue`, `.svelte`, and `.astro` files. Today the mode skips these files without saying so.

**Current status**: confirmed. We tested that `bun lint` can check these scripts with the project's own lint settings, so the separate config file that the issue proposes is not needed. The specification and the plan are written.

**Who is affected**: projects that use the fast mode and have Vue, Svelte, or Astro files. Other projects keep their commands and their results.

**What will not be covered**: templates, markup, styles, and the rules of the Vue, Svelte, and Astro ESLint plugins. Projects that need those keep ESLint for their components.

**Next steps**: we implement the change and report on the issue when it is ready. After the release, running `please-style init` again will update the lint commands of an existing project.

If we misunderstood something, please let us know on the issue. Thank you.

## Resolution

Hello. The work on your request to check Vue, Svelte, and Astro files in the fast lint mode ([#142](https://github.com/pleaseai/code-style/issues/142)) is finished and in review.

**What the problem was**: a project set up with `please-style init --fast` skipped its `.vue`, `.svelte`, and `.astro` files without saying so.

**What we changed**: in a project that has such files, the `lint` and `lint:fix` commands now also check their scripts. They follow the rules that `@pleaseai/eslint-config` has for these files, apart from some rules that report correct code or whose automatic fix would break it. The documentation names them. `please-style doctor` says when the commands and the files of a project do not match.

**How to check it**: after the release, upgrade `@pleaseai/code-style` and `@pleaseai/bun-lint-config`, run `please-style init` again, and accept the new lint commands. A `debugger` statement in the script of a component then makes `bun run lint` fail. Projects without such files keep their commands and results.

**What is still not checked**: templates, markup, styles, and the rules of the Vue, Svelte, and Astro ESLint plugins. Projects that need those keep ESLint for their components.

**Release status**: [PR #144](https://github.com/pleaseai/code-style/pull/144) is in review. The change will be in the first release after it is merged.

If you find another problem, please let us know on the issue. Thank you.
