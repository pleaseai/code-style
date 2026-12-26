## We are starting the setup command and docs step

Hello. This is the third and last step of [#127](https://github.com/pleaseai/code-style/issues/127), and this is how we understand it.

**What you asked for**: a faster way to lint and format that does not need ESLint. The first two steps added the ast-grep rules and the settings for `bun lint` and `bun fmt`, but you still have to copy the settings by hand.

**Current state**: the requirements are written and reviewed. Nothing is implemented yet.

**What to expect from this step**:

- `please-style init` asks whether you want the ESLint setup or the fast mode. `init --fast` chooses the fast mode without the question. ESLint stays the default.
- The fast mode adds the lint and format settings and the commands for `package.json`. It keeps format settings that you already have.
- If your project still has an ESLint or Prettier config, `init --fast` changes nothing and lists what to remove first.
- `please-style doctor` tells you whether the setup is complete.
- The docs site describes the mode, the rules it covers and drops, and measured times against ESLint, in English and Korean.

**What you need**: Bun 1.5.0 or later, also for your team and CI. With an older Bun, the new `lint` command does not stop by itself.

**Not in this step**: removing an existing ESLint setup for you, or closing the gaps in rule coverage.

If we misunderstood anything, please let us know on the issue.

## Resolution report

Hello. The third and last step of [#127](https://github.com/pleaseai/code-style/issues/127), the setup command and the docs page, is finished and is now in review.

**What was missing**: the settings for the fast lint mode existed, but you had to copy them by hand, and nothing told you whether the setup was complete.

**What we changed**: `please-style init --fast` now sets up `bun lint`, ast-grep, and `bun fmt` in one run, without ESLint or Prettier. It also adds the lint and format commands to `package.json`. Without `--fast`, `init` asks which setup you want, and ESLint stays the default. `please-style doctor` checks the result.

**How to check it**: run `please-style init --fast` in a project without ESLint and Prettier, then `bun run format` and `bun run lint:fix`, and `bun run format` once more. After that, `please-style doctor` should report nothing missing. If an ESLint or Prettier config is still there, `init --fast` changes nothing and lists what to remove.

**How fast it is**: on GitHub's Linux runners, ESLint took 8 to 24 seconds on the two projects we measured. The three tools of the fast mode together took less than half a second. ESLint does more work in that time, because it checks more rules and more file types.

**Known limits**:

- You need Bun 1.5.0 or later, also for your team and CI. With an older Bun, the new `lint` command does not stop by itself.
- 129 of the 359 JavaScript and TypeScript rules in our ESLint config have no replacement. The new docs page lists them by group.
- We tested on macOS and Linux. The parts that are specific to Windows have not been run there.

**Release status**: pull request [#134](https://github.com/pleaseai/code-style/pull/134) is still open. The mode will be in the first package release after it is merged.

If something does not work as described, please let us know on the issue.
