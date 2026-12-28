## Acknowledgment

Hello. We received the request to check Vue, Svelte, and Astro files in the fast lint mode ([#142](https://github.com/pleaseai/code-style/issues/142)). This is how we understand it.

**What was requested**: a project set up with `please-style init --fast` should also lint the scripts in its `.vue`, `.svelte`, and `.astro` files. Today the mode skips these files without saying so.

**Current status**: confirmed. We tested that `bun lint` can check these scripts with the project's own lint settings, so the separate config file that the issue proposes is not needed. The specification and the plan are written.

**Who is affected**: projects that use the fast mode and have Vue, Svelte, or Astro files. Other projects keep their commands and their results.

**What will not be covered**: templates, markup, styles, and the rules of the Vue, Svelte, and Astro ESLint plugins. Projects that need those keep ESLint for their components.

**Next steps**: we implement the change and report on the issue when it is ready. After the release, running `please-style init` again will update the lint commands of an existing project.

If we misunderstood something, please let us know on the issue. Thank you.
