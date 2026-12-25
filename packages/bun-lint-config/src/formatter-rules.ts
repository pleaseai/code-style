import type { BuiltinRules } from './generate'

/**
 * Rules in lint.toml that lint-fmt.toml leaves out, with the reason: they
 * contradict `bun fmt`, or only check layout that it decides. A rule that also
 * checks something else stays, such as `react/jsx-curly-brace-presence`.
 */
export const FORMATTER_RULES = {
  'react/jsx-closing-bracket-location': 'bun fmt places the closing bracket (`bracketSameLine`)',
  'react/jsx-closing-tag-location': 'bun fmt aligns the closing tag',
  'react/jsx-curly-newline': 'bun fmt breaks lines inside braces by line width',
  'react/jsx-curly-spacing': 'bun fmt prints no spaces inside JSX braces',
  'react/jsx-equals-spacing': 'bun fmt prints no spaces around `=` in props',
  'react/jsx-first-prop-new-line': 'bun fmt breaks props by line width',
  'react/jsx-indent-props': 'bun fmt indents props',
  'react/jsx-max-props-per-line': 'bun fmt breaks props by line width',
  'react/jsx-one-expression-per-line': 'contradicts bun fmt, which fills lines with text and elements',
  'react/jsx-tag-spacing': 'bun fmt prints the spaces inside tags',
  'unicorn/number-literal-case': 'contradicts bun fmt, which prints hexadecimal digits in lowercase',
} satisfies Record<string, string>

/** The native rules without `FORMATTER_RULES`, so that the generator does not write them. */
export function withoutFormatterRules(builtinRules: BuiltinRules): BuiltinRules {
  for (const id of Object.keys(FORMATTER_RULES)) {
    const rule = builtinRules.rules.find(({ id: builtinId }) => builtinId === id)
    if (rule === undefined) {
      throw new Error(`"${id}" is in FORMATTER_RULES, but Bun does not run it natively`)
    }
    if (rule.on_by_default) {
      throw new Error(`"${id}" is on by default in Bun, so leaving it out does not turn it off`)
    }
  }
  return { ...builtinRules, rules: builtinRules.rules.filter(({ id }) => !Object.hasOwn(FORMATTER_RULES, id)) }
}
