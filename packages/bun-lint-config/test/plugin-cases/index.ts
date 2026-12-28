import type { PluginCases } from './types'
import { JSDOC_CASES } from './jsdoc'
import { DIFFERENT_CASES, DISABLE_COMMENT_CASES, OTHER_CASES } from './other'
import { REGEXP_CASES } from './regexp'
import { SLOP_CASES } from './slop'
import { SONARJS_CASES } from './sonarjs'

export const PLUGIN_CASES: PluginCases = { ...REGEXP_CASES, ...JSDOC_CASES, ...SONARJS_CASES, ...SLOP_CASES, ...OTHER_CASES }

export { DIFFERENT_CASES, DISABLE_COMMENT_CASES }
