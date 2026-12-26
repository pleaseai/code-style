## We are starting the formatting step

Hello. This is the second step of [#127](https://github.com/pleaseai/code-style/issues/127), and this is how we understand it.

**What you asked for**: a faster way to lint and format that does not need the ESLint config. The first step, the `quality` rules for ast-grep, is released. This step adds formatting with `bun fmt`.

**Current state**: the requirements are written and reviewed. Nothing is implemented yet.

**What to expect from this step**:

- Shared format settings that you copy into your project: 2 spaces, single quotes, no semicolons, lines up to 120 characters, and sorted imports.
- A second set of `bun lint` settings that works together with `bun fmt`. With the current set, the two tools can undo each other's changes in some files.
- Nothing changes for projects that keep the current settings.
- `bun fmt` follows the Prettier style, which differs from the style of the ESLint config. Expect a large first formatting change in an existing project.

**Not in this step**: setup with the `please-style` command and a page on the docs site. They are the third step.

If we misunderstood anything, please let us know on the issue.

## Resolution report

Hello. The second step of [#127](https://github.com/pleaseai/code-style/issues/127), formatting with `bun fmt`, is finished and is now in review.

**What was missing**: a project that linted with our `bun lint` settings had no matching format settings. If it used `bun fmt` anyway, the linter and the formatter could keep undoing each other's changes.

**What we changed**: the package now has shared format settings, and a second set of lint settings that works with them. The second set leaves out 11 rules that contradict the formatter or only check layout. The existing lint settings are unchanged.

**How to check it**: remove the old lint and format settings from your `bunfig.toml`, add the two new files, and follow the first-run steps in the package's README. After that, running the lint fix again should change nothing. Expect a large first change, because the style follows Prettier.

**Known limits**:

- If the first statement after the imports starts with `(`, `[`, a template literal, or a regular expression, the two tools still disagree. The README shows how to write it instead.
- The first lint fix can break a method that has a quoted name and uses `super`. The README explains what to look for before you run it.

**Release status**: pull request [#132](https://github.com/pleaseai/code-style/pull/132) is still open. The settings will be in the first package release after it is merged.

**What comes next**: #127 stays open for the third step: setup with the `please-style` command and a page on the docs site. Until then, you add the files by hand.

If something does not work as described, please let us know on the issue.
