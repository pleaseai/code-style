import { peerDependencies } from '../package.json'

/** `@ast-grep/cli` with the range that this CLI supports. Without the range, most package managers install the latest version. */
export const AST_GREP_SPEC = `@ast-grep/cli@${peerDependencies['@ast-grep/cli']}`
