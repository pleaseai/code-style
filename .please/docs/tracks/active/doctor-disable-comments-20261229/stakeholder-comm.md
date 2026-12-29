## Request received

Thank you for the request. This is how we understand it.

**Request**: After a project moves to the fast lint mode, some of its `eslint-disable` comments stop working without a message, because the rules have other names there. `please-style doctor` should list these comments with the name to use.

**Current status**: Confirmed. The names are ignored as described, and so are they in `eslint-enable` comments. In Vue, Svelte, and Astro files, most of the old names still work.

**Impact**: Projects that use the fast lint mode see problems again that they had turned off on purpose. No other project is affected.

**Next steps**: `doctor` will list each comment that no longer works, with its file, line, and new name. It will not change your files. You will need to update `@pleaseai/bun-lint-config` to get the list, and `doctor` will tell you if yours is too old. The guide will explain the names in English and Korean.

Tell us if this does not match what you need.
