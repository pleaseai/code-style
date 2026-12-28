/** Code to lint, or a file name and code for a rule that depends on the name. The default name is `case.ts`. */
export type PluginCase = string | [name: string, code: string]

/** Cases by the ESLint id of the rule that reports them. */
export type PluginCases = Record<string, PluginCase[]>
