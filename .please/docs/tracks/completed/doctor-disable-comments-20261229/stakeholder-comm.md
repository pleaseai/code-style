## Request received

Thank you for the request. This is how we understand it.

**Request**: After a project moves to the fast lint mode, some of its `eslint-disable` comments stop working without a message, because the rules have other names there. `please-style doctor` should list these comments with the name to use.

**Current status**: Confirmed. The names are ignored as described, and so are they in `eslint-enable` comments. In Vue, Svelte, and Astro files, most of the old names still work.

**Impact**: Projects that use the fast lint mode see problems again that they had turned off on purpose. No other project is affected.

**Next steps**: `doctor` will list each comment that no longer works, with its file, line, and new name. It will not change your files. You will need to update `@pleaseai/bun-lint-config` to get the list, and `doctor` will tell you if yours is too old. The guide will explain the names in English and Korean.

Tell us if this does not match what you need.

## Resolution

Hello. The work on your request to list the `eslint-disable` comments that stop working in the fast lint mode ([#140](https://github.com/pleaseai/code-style/issues/140)) is finished and in review.

**What the problem was**: the fast lint mode has other names for some rules. It ignored a comment with an old name without a message, so problems that you had turned off on purpose came back.

**What we changed**: in a project that uses the fast lint mode, `please-style doctor` now lists each of these comments with its file, line, and the name to use. This includes `eslint-enable` comments and the scripts in Vue, Svelte, and Astro files. It does not change your files. The guide explains the names in English and Korean.

**How to check it**: after the release, upgrade `@pleaseai/code-style` and `@pleaseai/bun-lint-config`, and run `please-style doctor`. Rename the rules it lists and run it again. It then says that the rule names are OK. If it cannot check the comments, for example because `@pleaseai/bun-lint-config` is too old, it says so and names the package to update.

**What it does not find**: comments in the frontmatter of Astro files, and some rare forms of code. The guide and [PR #147](https://github.com/pleaseai/code-style/pull/147) list them.

**Release status**: PR #147 is in review. The change will be in the first release after it is merged.

If you find another problem, please let us know on the issue. Thank you.
