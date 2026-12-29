// The `bun lint --flavor eslint` config for the JSON and Markdown files of a
// project in the fast lint mode. Bun runs its own version of these rules when a
// plugin has the name of the ESLint package, which does not have to be installed.
import { spawnSync } from 'node:child_process'
import process from 'node:process'
import settings from './fmt.toml'

const json = {
  meta: { name: '@eslint/json' },
  rules: { 'no-duplicate-keys': {} },
  languages: { jsonc: {}, json5: {} },
}

const MARKDOWN_RULES = [
  'heading-increment',
  'no-duplicate-definitions',
  'no-empty-definitions',
  'no-empty-images',
  'no-empty-links',
  'no-invalid-label-refs',
  'no-missing-atx-heading-space',
  'no-missing-link-fragments',
  'no-multiple-h1',
  'no-reference-like-urls',
  'no-reversed-media-syntax',
  'no-space-in-emphasis',
  'no-unused-definitions',
  'require-alt-text',
  'table-column-count',
]

const markdown = {
  meta: { name: '@eslint/markdown' },
  rules: Object.fromEntries(MARKDOWN_RULES.map(name => [name, {}])),
  languages: { gfm: {} },
}

// git sets GIT_DIR without GIT_WORK_TREE for hooks in a linked worktree, and then takes the current directory as the top.
const gitEnv = { ...process.env }
if (gitEnv.GIT_WORK_TREE === undefined) {
  delete gitEnv.GIT_DIR
  delete gitEnv.GIT_INDEX_FILE
}

/**
 * Paths in the current directory that git ignores. Bun reads no .gitignore next to a `--config` file.
 * Empty outside a repository, and git does not look into submodules or other repositories inside this one.
 */
function gitIgnored(...args) {
  // Like Bun for code, leave out the global ignore file of the user, and match the case of an ignored name, which git
  // does not by default on macOS and Windows.
  const { status, stdout } = spawnSync('git', ['-c', 'core.excludesFile=', '-c', 'core.ignorecase=false', 'ls-files', '-iz', '--exclude-standard', ...args], { env: gitEnv, encoding: 'utf-8', maxBuffer: Infinity })
  // In a project that is an ignored directory itself, git lists `./`. Nothing counts as ignored there.
  return status === 0 ? stdout.split('\0').filter(path => path !== '' && path !== './') : []
}

function escapeGlob(path) {
  return path.replace(/[\\!#*?[\]{}()|+@]/g, String.raw`\$&`)
}

const ignored = [...gitIgnored('--others', '--directory'), ...gitIgnored('--cached')].map(escapeGlob)
const jsonRules = { 'json/no-duplicate-keys': 'error' }

export default [
  { ignores: [...settings.fmt.ignorePatterns, ...ignored] },
  { files: ['**/*.json'], plugins: { json }, language: 'json/jsonc', rules: jsonRules },
  // `bun fmt` keeps trailing commas only in these files.
  { files: ['**/*.jsonc'], plugins: { json }, language: 'json/jsonc', languageOptions: { allowTrailingCommas: true }, rules: jsonRules },
  { files: ['**/*.json5'], plugins: { json }, language: 'json/json5', rules: jsonRules },
  {
    files: ['**/*.md'],
    plugins: { markdown },
    language: 'markdown/gfm',
    rules: Object.fromEntries(MARKDOWN_RULES.map(name => [`markdown/${name}`, 'error'])),
  },
]
