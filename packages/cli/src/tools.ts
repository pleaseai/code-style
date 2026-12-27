import type { Language } from './languages.js'

/**
 * Registry of tools this CLI knows how to install + configure.
 *
 * Each tool declares:
 * - `id`:       unique key used by prompts and doctor output
 * - `label`:    human-readable name shown in the checkbox UI
 * - `packages`: npm packages installed when this tool is selected
 * - `apply`:    side-effect applied after packages are installed
 *               (returns a list of file labels that were created/updated)
 * - `optIn`:    left out of `--yes`; only applied when picked explicitly
 */
export interface ToolContext {
  cwd: string
  /** If true, skip interactive confirmations (CI / --yes mode). */
  autoAccept: boolean
  /** Tools chosen in this run; unset when the caller has no selection (the code-organization pointer is then kept). */
  selectedToolIds?: ToolId[]
  languages?: Language[]
  /** Whether this run sets up the fast lint mode; unset when the caller does not know, then `bunfig.toml` decides. */
  fast?: boolean
  /** Whether the fast mode runs the plugin rules; unset when the caller does not know, then `bunfig.toml` decides. */
  plugins?: boolean
}

export interface ToolApplyResult {
  /** Files created (absolute labels like `eslint.config.mjs`). */
  created: string[]
  /** Files updated in place. */
  updated: string[]
  /** Files skipped because the user declined overwrite. */
  skipped: string[]
}

export function mergeResults(results: ToolApplyResult[]): ToolApplyResult {
  const merged: ToolApplyResult = { created: [], updated: [], skipped: [] }
  for (const r of results) {
    merged.created.push(...r.created)
    merged.updated.push(...r.updated)
    merged.skipped.push(...r.skipped)
  }
  return merged
}

export interface Tool {
  id: ToolId
  label: string
  packages: string[]
  /** Installed with the tool, but `doctor` does not require them. */
  optionalPackages?: string[]
  apply: (ctx: ToolContext) => Promise<ToolApplyResult>
  optIn?: boolean
}

export type ToolId
  = | 'eslint-config'
    | 'prettier-config'
    | 'editorconfig'
    | 'agents-md'
    | 'ast-grep'
    | 'bun-lint-config'

export const EMPTY_RESULT: ToolApplyResult = {
  created: [],
  updated: [],
  skipped: [],
}
