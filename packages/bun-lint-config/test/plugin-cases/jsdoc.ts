import type { PluginCases } from './types'

/** Own examples for `eslint-plugin-jsdoc`. */
export const JSDOC_CASES: PluginCases = {
  'jsdoc/check-access': [
    '/** @access hidden */\nexport function open() {}\n',
    '/**\n * Opens it.\n * @public\n * @private\n */\nexport function open() {}\n\n/** @access */\nexport const closed = 1\n',
  ],
  'jsdoc/check-alignment': [
    '/**\n  * Opens it.\n    * @returns nothing\n */\nexport function open() {}\n',
    'export class Door {\n  /**\n  * Opens it.\n  */\n  open() {}\n}\n',
  ],
  'jsdoc/check-param-names': [
    '/**\n * Adds.\n * @param a - first\n * @param c - second\n */\nexport function add(a: number, b: number) {\n  return a + b\n}\n',
    '/**\n * @param options - all of them\n * @param options.size - known\n * @param options.color - unknown\n */\nexport const paint = ({ size }: { size: number }) => size\n',
    '/**\n * @param a - first\n * @param a - again\n */\nexport function twice(a: number) {\n  return a\n}\n\nexport class Box {\n  /**\n   * @param missing - not there\n   */\n  constructor(public size: number) {}\n}\n',
  ],
  'jsdoc/check-property-names': [
    '/**\n * @typedef {object} Point\n * @property {number} x - left\n * @property {number} x - again\n */\nexport const origin = { x: 0 }\n',
    ['case.js', '/**\n * @typedef {object} Shape\n * @property {number} size.width - no root\n */\nexport const shape = {}\n'],
  ],
  'jsdoc/check-types': [
    '/** @type {String} */\nexport const name = \'a\'\n',
    ['case.js', '/**\n * @param {Number} a - first\n * @returns {Array<Boolean>} all\n */\nexport function list(a) {\n  return [a > 1]\n}\n'],
  ],
  'jsdoc/empty-tags': [
    '/** @async now */\nexport async function open() {}\n',
    'export class Door {\n  /**\n   * Opens it.\n   * @override because it can\n   */\n  open() {}\n}\n',
  ],
  'jsdoc/implements-on-classes': [
    '/** @implements {Openable} */\nexport function open() {}\n',
    '/** @implements {Openable} */\nexport class Door {}\n\n/** @implements {Openable} */\nexport const close = () => 1\n',
  ],
  'jsdoc/multiline-blocks': [
    '/** Opens it.\n */\nexport function open() {}\n',
    'export interface Door {\n  /** The size\n   * in meters */\n  size: number\n}\n',
  ],
  'jsdoc/no-defaults': [
    '/**\n * @param {number} [a=1] - first\n */\nexport function add(a = 1) {\n  return a\n}\n',
    '/** @default 3 */\nexport const size = 3\n',
  ],
  'jsdoc/no-multi-asterisks': [
    '/**\n ** Opens it.\n */\nexport function open() {}\n',
    '/**\n * Closes it.\n **/\nexport function close() {}\n',
  ],
  'jsdoc/require-param-name': [
    '/**\n * @param\n */\nexport function open(a: number) {\n  return a\n}\n',
    ['case.js', '/**\n * @param {number}\n */\nexport const open = a => a\n'],
  ],
  'jsdoc/require-property': [
    '/** @typedef {object} Point */\nexport const origin = { x: 0 }\n',
    ['case.js', '/**\n * @namespace {Object} Shapes\n */\nexport const Shapes = {}\n'],
  ],
  'jsdoc/require-property-description': [
    '/**\n * @typedef {object} Point\n * @property {number} x\n */\nexport const origin = { x: 0 }\n',
    ['case.js', '/**\n * @typedef {object} Point\n * @property {number} x - left\n * @prop {number} y\n */\n'],
  ],
  'jsdoc/require-property-name': [
    '/**\n * @typedef {object} Point\n * @property {number}\n */\nexport const origin = { x: 0 }\n',
    ['case.js', '/**\n * @typedef {object} Point\n * @property\n */\n'],
  ],
  'jsdoc/require-returns-check': [
    '/**\n * @returns the size\n */\nexport function size() {}\n',
    '/**\n * @returns {number} the size\n */\nexport function size(a: number) {\n  if (a > 1) {\n    return a\n  }\n}\n\n/**\n * @returns the size\n * @returns again\n */\nexport const twice = () => 2\n',
  ],
  'jsdoc/require-returns-description': [
    '/**\n * @returns {number}\n */\nexport function size() {\n  return 1\n}\n',
    'export class Door {\n  /**\n   * The size.\n   * @returns\n   */\n  get size() {\n    return 1\n  }\n}\n',
  ],
  'jsdoc/require-yields-check': [
    '/**\n * @yields the sizes\n */\nexport function* sizes() {}\n',
    '/**\n * @yields {number} the sizes\n */\nexport function* sizes() {\n  yield\n}\n\n/**\n * @yields once\n * @yields twice\n */\nexport function* more() {\n  yield 1\n}\n',
  ],
}
