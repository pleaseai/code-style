import type { PluginCases } from './types'

const re = (...literals: string[]): string => literals.map((literal, i) => `export const pattern${i} = ${literal}`).join('\n')

/** Own examples for `eslint-plugin-regexp`, one or more lines per rule. */
export const REGEXP_CASES: PluginCases = {
  'regexp/confusing-quantifier': [re(String.raw`/(?:a?b*)+/`, String.raw`/x(?:c*|d)+y/`)],
  'regexp/control-character-escape': [re(String.raw`/\x09/`, String.raw`/\u000a|b/`, '/a\tb/', String.raw`/\cJ/`, String.raw`new RegExp('\\x0d')`)],
  'regexp/match-any': [re(String.raw`/[\s\S]/`, String.raw`/a[\w\W]*/`, String.raw`/[^]/`)],
  'regexp/negation': [re(String.raw`/[^\d]/`, String.raw`/[^\s]+/`, String.raw`/[^\p{ASCII}]/u`)],
  'regexp/no-contradiction-with-assertion': [re(String.raw`/a\b(?:b|-)c/`, String.raw`/(?=b)a*b/`, String.raw`/a(?!b)b*/`)],
  'regexp/no-dupe-characters-character-class': [re(String.raw`/[aba]/`, String.raw`/[\d5]/`, String.raw`/[a-fc]/`)],
  'regexp/no-dupe-disjunctions': [re(String.raw`/foo|bar|foo/`, String.raw`/^(?:\w|a)$/`)],
  'regexp/no-empty-alternative': [re(String.raw`/a|b|/`, String.raw`/(?:|c)d/`)],
  'regexp/no-empty-capturing-group': [re(String.raw`/a()/`, String.raw`/(\b)c/`)],
  'regexp/no-empty-character-class': [re(String.raw`/a[]/`, String.raw`/[a&&b]/v`)],
  'regexp/no-empty-group': [re(String.raw`/a()b/`, String.raw`/(?:|)c/`)],
  'regexp/no-empty-lookarounds-assertion': [re(String.raw`/a(?=)/`, String.raw`/(?<!)b/`, String.raw`/(?=|c)d/`)],
  'regexp/no-empty-string-literal': [re(String.raw`/[\q{}]/v`, String.raw`/[a\q{|}]/v`)],
  'regexp/no-escape-backspace': [re(String.raw`/[\b]/`, String.raw`/a[x\b]c/`)],
  'regexp/no-extra-lookaround-assertions': [re(String.raw`/a(?=b(?=c))/`, String.raw`/(?<=(?<=a)b)c/`)],
  'regexp/no-invalid-regexp': [
    re(String.raw`new RegExp('(')`, String.raw`new RegExp('a', 'gg')`, String.raw`new RegExp('[b-a]')`),
    'export function build(source: string) {\n  return [new RegExp(source, \'uv\'), new RegExp(source, \'gg\')]\n}\n',
  ],
  'regexp/no-invisible-character': [re('/a\u00A0b/', '/[\u200B\uFEFF]/')],
  'regexp/no-lazy-ends': [
    'export const found = /a+?/.test(\'aa\')\nexport const other = /b{2,4}?/.exec(\'bbb\')\nexport const last = \'c\'.match(/c*?/)\n',
    // How the pattern is used decides, which needs the scopes.
    'const inner = /a??/\nexport const has = (text: string) => inner.test(text)\nexport const partial = /b+?/\n',
  ],
  'regexp/no-legacy-features': [
    'export function last(text: string) {\n  /a(b)/.exec(text)\n  return [RegExp.$1, RegExp.lastMatch, RegExp[\'$&\']]\n}\n',
    'const pattern = /a/\npattern.compile(\'b\')\nexport { pattern }\n',
    // A local class that hides the global.
    'class RegExp { static $1 = \'\' }\nexport const own = RegExp.$1\n',
  ],
  'regexp/no-misleading-capturing-group': [re(String.raw`/\d+(\d*)/`, String.raw`/a+(a+b)/`)],
  'regexp/no-misleading-unicode-character': [
    re('/[\u{1F44D}]/', '/\u{1F468}\u200D\u{1F469}\u200D\u{1F466}+/u', '/[\u{1F1E9}\u{1F1EA}]/u'),
    'export const text = \'\u{1F600}\'.replace(/[\u{1F600}\u{1F601}]/, \'\')\n',
  ],
  'regexp/no-missing-g-flag': [
    'export const all = \'aba\'.matchAll(/a/)\nexport const replaced = \'aba\'.replaceAll(/b/i, \'c\')\n',
    // The pattern and the string are known only through variables.
    'const pattern = /a/\nconst text = `aba`\nexport const all = [...text.matchAll(pattern)]\nexport function replace(input: string) {\n  return input.replaceAll(new RegExp(\'b\'), \'\')\n}\n',
  ],
  'regexp/no-non-standard-flag': [re(String.raw`new RegExp('a', 'l')`, String.raw`RegExp('b', 'gx')`), 'export const build = (source: string) => new RegExp(source, \'l\')\n'],
  'regexp/no-obscure-range': [re(String.raw`/[ -~]/`, String.raw`/[A-z]/`, String.raw`/[\x00-Z]/`)],
  'regexp/no-optional-assertion': [re(String.raw`/a(?:$|b)?/`, String.raw`/(?:\b|x)*y/`)],
  'regexp/no-potentially-useless-backreference': [re(String.raw`/(?:(a)|b)\1/`, String.raw`/(c)?d\1/`)],
  'regexp/no-super-linear-backtracking': [re(String.raw`/(?:a+)+$/`, String.raw`/\b\d+\w+$/`), 'export const trimmed = \' a \'.replace(/^.*(?:b|c)*.*$/, \'\')\n'],
  'regexp/no-trivially-nested-assertion': [re(String.raw`/(?=$)/`, String.raw`/(?!\b)a/`, String.raw`/(?<=^)b/`)],
  'regexp/no-trivially-nested-quantifier': [re(String.raw`/(?:a?)+/`, String.raw`/(?:b{1,2})*/`, String.raw`/(?:c{2}){3}/`)],
  'regexp/no-unused-capturing-group': [
    'export const found = /(a)b/.test(\'ab\')\nexport const year = /(?<year>\\d{4})/.test(\'2026\')\n',
    // The use of the groups decides, also through variables.
    'const first = /(a)(b)/\nexport function read(text: string) {\n  const match = first.exec(text)\n  return match ? match[1] : undefined\n}\n',
    'const named = /(?<used>a)(?<unused>b)/\nexport function read(text: string) {\n  return named.exec(text)?.groups?.used\n}\n',
    'export const swapped = \'ab\'.replace(/(a)(b)/, \'$2\')\nexport const kept = \'ab\'.replace(/(a)(b)/, (_, a, b) => b + a)\n',
  ],
  'regexp/no-useless-assertions': [re(String.raw`/a\bb/`, String.raw`/c(?=d)e/`, String.raw`/f$g/`)],
  'regexp/no-useless-backreference': [re(String.raw`/\1(a)/`, String.raw`/(b\1)/`, String.raw`/(?:(c)|\1d)/`, String.raw`/(?=(\b))\1e/`)],
  'regexp/no-useless-character-class': [re(String.raw`/[a]/`, String.raw`/b[\d]/`, String.raw`/[.]c/`)],
  'regexp/no-useless-dollar-replacements': [
    'export const a = \'ab\'.replace(/(a)b/, \'$2\')\nexport const b = \'ab\'.replace(/(?<x>a)b/, \'$<y>\')\n',
    'const pattern = /(a)/g\nexport function swap(text: string) {\n  return text.replaceAll(pattern, \'$3\')\n}\n',
  ],
  'regexp/no-useless-escape': [re(String.raw`/\a\-/`, String.raw`/[\.]b/`, String.raw`new RegExp('\\:')`)],
  'regexp/no-useless-flag': [
    'export const digits = /\\d/i.test(\'1\')\nexport const lines = /a/m.test(\'a\')\nexport const dot = /b/s.test(\'b\')\n',
    // Whether `g` and `y` do something depends on how the pattern is used.
    'const pattern = /a/g\nexport const has = (text: string) => text.search(pattern)\nexport const parts = \'a-b\'.split(/-/g)\nexport const sticky = \'a-b\'.split(/-/y)\n',
    'const pattern = /a/g\nexport function read(text: string) {\n  return pattern.test(text)\n}\n',
  ],
  'regexp/no-useless-lazy': [re(String.raw`/a{3}?/`, String.raw`/b+?c/`)],
  'regexp/no-useless-non-capturing-group': [re(String.raw`/(?:a)/`, String.raw`/(?:bc)d/`, String.raw`/(?:[e-g])+/`)],
  'regexp/no-useless-quantifier': [re(String.raw`/a{1}/`, String.raw`/(?:\b)+b/`, String.raw`/(?:c*)?/`)],
  'regexp/no-useless-range': [re(String.raw`/[a-a]/`, String.raw`/[b-c]/`)],
  'regexp/no-useless-set-operand': [re(String.raw`/[\w&&\d]/v`, String.raw`/[\w--\s]/v`)],
  'regexp/no-useless-string-literal': [re(String.raw`/[\q{a}]/v`, String.raw`/[\q{b|cd}]/v`)],
  'regexp/no-useless-two-nums-quantifier': [re(String.raw`/a{2,2}/`, String.raw`/b{0,0}/`)],
  'regexp/no-zero-quantifier': [re(String.raw`/a{0}/`, String.raw`/(b){0,0}c/`)],
  'regexp/optimal-lookaround-quantifier': [re(String.raw`/(?=a*)/`, String.raw`/a(?!b+)/`, String.raw`/(?<=c{2,})d/`)],
  'regexp/optimal-quantifier-concatenation': [re(String.raw`/\w+\d{4}/`, String.raw`/a*a+/`, String.raw`/\d\d+/`)],
  'regexp/prefer-character-class': [re(String.raw`/a|b|c/`, String.raw`/x(?:\d|e|f)y/`)],
  'regexp/prefer-d': [re(String.raw`/[0-9]/`, String.raw`/[^0-9]+/`, String.raw`new RegExp('[0-9]')`), ['case.jsx', 'export const Digit = () => <input pattern="[0-9]" title={/[0-9]/.source} />\n']],
  'regexp/prefer-plus-quantifier': [re(String.raw`/a{1,}/`, String.raw`/(?:bc){1,}?d/`)],
  'regexp/prefer-predefined-assertion': [re(String.raw`/a(?!\w)/`, String.raw`/(?<![\s\S])b/`, String.raw`/c(?=\W)/`)],
  'regexp/prefer-question-quantifier': [re(String.raw`/a{0,1}/`, String.raw`/(?:b|)c/`)],
  'regexp/prefer-range': [re(String.raw`/[abcd]/`, String.raw`/[1234x]/`)],
  'regexp/prefer-set-operation': [re(String.raw`/(?!a)\w/v`, String.raw`/\p{L}(?<=[b-z])/v`)],
  'regexp/prefer-star-quantifier': [re(String.raw`/a{0,}/`, String.raw`/(?:bc){0,}/`)],
  'regexp/prefer-unicode-codepoint-escapes': [re(String.raw`/\ud83d\ude00/u`, String.raw`/[\uD83D\uDE00]a/u`)],
  'regexp/prefer-w': [re(String.raw`/[a-zA-Z0-9_]/`, String.raw`/[^\da-zA-Z_]/`, String.raw`/[0-9a-z_]/i`)],
  'regexp/simplify-set-operations': [re(String.raw`/[[^a]&&[^b]]/v`, String.raw`/[\w&&[^\d]]/v`)],
  'regexp/sort-flags': [re(String.raw`/a^/mg`, String.raw`new RegExp('b', 'yi')`)],
  'regexp/strict': [re(String.raw`/]/`, String.raw`/a{b/`, String.raw`/\u{42}/`, String.raw`/\8/`)],
  'regexp/use-ignore-case': [re(String.raw`/[a-zA-Z]/`, String.raw`/[aA][bB]/`)],
}
