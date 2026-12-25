## We received your request

Hello, and thank you for the request in [#127](https://github.com/pleaseai/code-style/issues/127). This is how we understand it.

**What you asked for**: a faster way to lint and format that does not need the ESLint config or its JavaScript plugins. The first step is to make the 12 `quality` rules available through the ast-grep config.

**Current state**: the first step is ready for review: all 12 rules are available as an opt-in set, with their gaps documented. The second and third steps (formatting, and setup with the `please-style` command) are not started.

**What to expect from this step**:

- All 12 rules will be available as an opt-in set. Nothing changes for projects that do not turn it on.
- Most rules catch fewer cases than the ESLint version, because ast-grep does not follow variables and type aliases. Each known gap is documented.
- The comparisons with ESLint found no correct code that the rules report.

**Next step**: we will post the decision for each rule on #127, with a recommendation on whether to continue with formatting.

If we misunderstood anything, please let us know on the issue.

## Resolution report

Hello. The first step of [#127](https://github.com/pleaseai/code-style/issues/127) is finished and is now in review.

**What was missing**: the 12 `quality` rules were only available to projects that run the ESLint config with its JavaScript plugins.

**What we changed**: all 12 rules now also exist as an opt-in set for ast-grep, so a project can check them without ESLint. One rule gives the same result as ESLint on everything we compared. The other 11 miss some cases, and each guide lists them.

**How to check it**: add the package's `quality` directory to `ruleDirs` in your `sgconfig.yml` and run `ast-grep scan`. Code such as `input as unknown as User` is then reported. Without that setting, nothing changes. Some rules are slow on very large files; the guide explains how to exclude such files.

**Release status**: pull request [#128](https://github.com/pleaseai/code-style/pull/128) is still open. The rules will be in the first package release after it is merged.

**What comes next**: we recommend continuing with the formatting step. #127 stays open for it and for the setup step.

If you find code that is reported by mistake, please let us know on the issue.
