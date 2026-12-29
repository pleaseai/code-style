## Acknowledgment

Hello, and thank you for the request. This is how we understand it.

**Your request**: The fast lint mode does not check JSON, YAML, TOML, and Markdown files. You asked which of the missing checks matter and how to bring them back.
**Current status**: We confirmed the gap. The formatter fixes the layout of these files, but a duplicate key or a broken link passes unnoticed.
**Impact**: Projects that use the fast lint mode lose these checks when they move from ESLint. Projects that use the ESLint setup are not affected.
**Next steps**: We plan to check JSON, Markdown, and YAML files in every fast mode project without further packages to install. TOML files will only be formatted, because the tools of the fast mode cannot check them. We will list every check that the mode does not replace, with the reason.

If we misunderstood something, please let us know. Thank you.
