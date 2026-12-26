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
