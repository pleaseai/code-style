import { defineConfig } from 'tsdown'

export default defineConfig({
  entry: ['src/index.ts'],
  format: 'esm',
  dts: true,
  clean: true,
  target: 'node22',
  platform: 'node',
  shims: true,
  // The version in this file is a build-time value, and Node.js cannot import JSON without an import attribute.
  deps: { alwaysBundle: ['@pleaseai/ast-grep-config/package.json'] },
  // Pin the extensions to the `.mjs` / `.d.mts` paths in package.json
  // `exports`. tsdown's default changed from `.js` to `.mjs` around 0.21.5, so
  // a tsdown bump could otherwise ship entry points the `exports` map misses
  // (ERR_PACKAGE_PATH_NOT_EXPORTED).
  outExtensions: () => ({ js: '.mjs', dts: '.d.mts' }),
})
