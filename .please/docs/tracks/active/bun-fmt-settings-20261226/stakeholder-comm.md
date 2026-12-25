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
