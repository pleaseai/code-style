// Prints the ESLint results for the files of a project as JSON. component-parity.test.ts runs one process per file type.
import process from 'node:process'
import { ESLint } from 'eslint'
import { loadEslintConfigs } from '../../src/sources'

async function run(root: string, pattern: string): Promise<void> {
  const linter = new ESLint({ cwd: root, overrideConfigFile: true, overrideConfig: await loadEslintConfigs({ components: true }) })
  const results = await linter.lintFiles([pattern])
  // On Linux, Bun 1.5.0 repeats a part of a large output when `Bun.write(Bun.stdout, …)` writes it to a pipe.
  process.stdout.write(JSON.stringify(results.map(({ filePath, messages }) => ({ filePath, messages }))))
}

const [root = '.', pattern = '.'] = process.argv.slice(2)
void run(root, pattern)
