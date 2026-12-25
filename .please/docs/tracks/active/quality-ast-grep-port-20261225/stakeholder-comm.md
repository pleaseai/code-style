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
