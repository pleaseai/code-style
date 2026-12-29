import process from 'node:process'
import { LANGUAGES } from './languages.js'

export type Locale = 'en' | 'ko'

interface Messages {
  appTitle: string
  detectedPm: (pm: string) => string
  selectTools: string
  alreadyInstalled: string
  nothingSelected: string
  installing: string
  installFailed: string
  installDone: string
  overwritePrompt: (file: string) => string
  skipped: (file: string) => string
  created: (file: string) => string
  updated: (file: string) => string
  agentsBlockUpdated: string
  astGrepPlugNPlay: string
  editorconfigPlugNPlay: string
  bunLintPlugNPlay: string
  bunLintExistingSection: string
  bunLintNextToEslint: string
  selectSetup: string
  setupEslint: string
  setupFast: string
  leaveFastMode: string
  fastStopped: string
  fastNoPackageJson: string
  fastPlugNPlay: string
  fastBunMissing: (minimum: string) => string
  fastBunBroken: (minimum: string) => string
  fastBunOld: (version: string, minimum: string) => string
  fastLintConflict: (path: string) => string
  fastFormatConflict: (path: string) => string
  fastOwnLintSettings: string
  fastOutdatedPackage: (name: string, files: string) => string
  fastNoComponentSettings: string
  fastStoppedAfterInstall: (problem: string) => string
  fastFormatFailed: (reason: string) => string
  pluginsNeedFast: string
  pluginsConfirm: string
  pluginsFilesMissing: string
  pluginsUnresolved: (packages: string) => string
  pluginsLeftover: (packages: string) => string
  pluginsRuleEntries: (rules: string) => string
  pluginsTypeScriptStop: (version: string, range: string) => string
  pluginsTypeScriptWarning: (version: string, range: string) => string
  doctorHeading: string
  doctorFastHeading: string
  doctorScriptDiffers: (command: string) => string
  doctorConflict: (conflict: string) => string
  doctorComponentsUnchecked: (scripts: string) => string
  doctorComponentsGone: (scripts: string) => string
  doctorDataUnchecked: (files: string, command: string) => string
  doctorPluginsOn: string
  doctorPluginsOff: string
  doctorPluginsUnknown: string
  doctorDisableComments: string
  doctorIgnoredNames: string
  doctorUselessNames: string
  doctorYamlNames: string
  doctorCommentsUnchecked: (reason: string) => string
  doctorNoRuleNames: (cmd: string) => string
  doctorNoAstGrep: (cmd: string) => string
  doctorOk: string
  doctorMissing: string
  guideSymlink: (path: string) => string
  doctorNotSelected: string
  done: string
  cancelled: string
  unknownCommand: (cmd: string) => string
  unexpectedArguments: (args: string) => string
  optionBeforeCheck: (option: string) => string
  deprecatedLangFlag: (locale: Locale) => string
  ignoredLangFlag: (locale: Locale) => string
  invalidLocaleFlag: (value: string) => string
  invalidLangFlag: (value: string) => string
  selectLanguages: string
  doctorLanguages: (languages: string) => string
  doctorNoLanguages: string
  doctorSelectedLanguages: (languages: string) => string
  doctorAntislopMissing: (pkg: string) => string
  doctorAntislopInstall: (cmd: string) => string
  doctorAntislopOff: string
  antislopConfirm: (pkgs: string, cmd: string) => string
  antislopNotInstalled: (cmd: string) => string
  antislopNextSteps: (exec: string) => string
  usage: string
  checkUsage: string
}

interface NextStepNotes {
  fix: string
  suppressAll: string
  prune: string
}

function nextSteps(exec: string, heading: string, notes: NextStepNotes): string {
  const steps = [
    [`${exec} eslint . --fix`, notes.fix],
    [`${exec} eslint . --suppress-all`, notes.suppressAll],
    [`${exec} eslint . --prune-suppressions`, notes.prune],
  ] as const
  const width = Math.max(...steps.map(([command]) => command.length)) + 3
  return [heading, ...steps.map(([command, note]) => `  ${command.padEnd(width)}${note}`)].join('\n')
}

const messages: Record<Locale, Messages> = {
  en: {
    appTitle: 'PleaseAI code-style setup',
    detectedPm: pm => `Detected package manager: ${pm}`,
    selectTools: 'Select items to install or update',
    alreadyInstalled: '(installed)',
    nothingSelected: 'Nothing selected, exiting.',
    installing: 'Installing packages…',
    installFailed: 'Package installation failed. Check your network or install manually.',
    installDone: 'Packages installed.',
    overwritePrompt: file => `${file} already exists. Overwrite?`,
    skipped: file => `Skipped ${file}`,
    created: file => `Created ${file}`,
    updated: file => `Updated ${file}`,
    agentsBlockUpdated: 'Refreshed AGENTS.md pleaseai-code-style block.',
    astGrepPlugNPlay: 'Yarn Plug\'n\'Play has no node_modules, so ast-grep cannot read the rules from node_modules/@pleaseai/ast-grep-config. Set `nodeLinker: node-modules` in .yarnrc.yml, run yarn install, and run init again.',
    editorconfigPlugNPlay: 'Yarn Plug\'n\'Play has no node_modules, so .editorconfig was not copied from node_modules/@pleaseai/editorconfig. Copy it with: yarn node -e "const fs = require(\'fs\'); fs.copyFileSync(require.resolve(\'@pleaseai/editorconfig/.editorconfig\'), \'.editorconfig\', fs.constants.COPYFILE_EXCL)"',
    bunLintPlugNPlay: 'Yarn Plug\'n\'Play has no node_modules, so bunfig.toml was not written from node_modules/@pleaseai/bun-lint-config. Set `nodeLinker: node-modules` in .yarnrc.yml, run yarn install, and run init again.',
    bunLintExistingSection: 'bunfig.toml already has lint settings outside the @pleaseai/bun-lint-config block, so it was left unchanged. Remove its [lint] tables and lint.* keys, then run init again.',
    bunLintNextToEslint: 'This project also uses ESLint. Next to an eslint.config.* file, `bun lint` reads that config and applies the bunfig.toml [lint] keys on top of it, so use one or the other.',
    selectSetup: 'Select the lint and format setup',
    setupEslint: 'ESLint (@pleaseai/eslint-config)',
    setupFast: 'Fast lint mode (bun lint, ast-grep, and bun fmt, without ESLint)',
    leaveFastMode: 'This project uses the fast lint mode. To switch to ESLint, remove the @pleaseai/bun-lint-config block from bunfig.toml and the lint and format scripts from package.json, then run init again.',
    fastStopped: 'The fast lint mode cannot be set up yet. Nothing was installed or changed. Fix this first:',
    fastNoPackageJson: 'There is no package.json, and the mode adds packages and scripts to it.',
    fastPlugNPlay: 'Yarn Plug\'n\'Play has no node_modules, which the mode reads its settings and rules from. Set `nodeLinker: node-modules` in .yarnrc.yml and run yarn install.',
    fastBunMissing: minimum => `There is no \`bun\` on PATH. Install Bun ${minimum} or later.`,
    fastBunBroken: minimum => `The \`bun\` that package scripts run does not start. If it is the \`bun\` package in node_modules, run its postinstall script or remove the package. Otherwise, reinstall Bun ${minimum} or later.`,
    fastBunOld: (version, minimum) => `Bun ${version} is too old: it runs a \`lint\` script that calls \`bun lint\` in an endless loop. Install Bun ${minimum} or later. A \`bun\` package in the project's dependencies takes precedence over \`PATH\`.`,
    fastLintConflict: path => `${path}: \`bun lint\` reads this config too. Remove it.`,
    fastFormatConflict: path => `${path}: \`bun fmt\` reads this config too. Remove it.`,
    fastOwnLintSettings: 'bunfig.toml has its own lint settings. Remove its [lint] tables and lint.* keys. After the setup, add your own rules as [[lint.overrides]] tables after the managed block.',
    fastOutdatedPackage: (name, files) => `The installed ${name} is missing ${files}. Upgrade it to the latest version and run init again.`,
    fastNoComponentSettings: 'The installed @pleaseai/bun-lint-config has no settings for the scripts of Vue, Svelte, and Astro files, which this project has. Upgrade it to the latest version and run init again.',
    fastStoppedAfterInstall: problem => `The packages were installed, but no settings were written. ${problem}`,
    fastFormatFailed: reason => `\`bun fmt\` could not format the bunfig.toml settings: ${reason}`,
    pluginsNeedFast: '--plugins needs the fast lint mode, which this project does not use. Run `init --fast --plugins`. Nothing was installed or changed.',
    pluginsConfirm: 'Turn on the plugin rules? They add most of the remaining rules through ESLint plugins, at the cost of more packages and a slower lint.',
    pluginsFilesMissing: 'The installed @pleaseai/bun-lint-config is missing lint-plugins.toml or its pluginPackages list, so no settings were written. Upgrade it to the latest version and run init again.',
    pluginsUnresolved: packages => `No settings were written, because these packages of the plugin rules cannot be resolved from this directory: ${packages}. Install them and run init again.`,
    pluginsLeftover: packages => `The plugin rules are off. Nothing was uninstalled; you may no longer need: ${packages}`,
    pluginsRuleEntries: rules => `bunfig.toml still names plugin rules outside the managed block: ${rules}. Remove these entries, because bun lint stops on them.`,
    pluginsTypeScriptStop: (version, range) => `No settings were written. The plugin rules need TypeScript ${range}, but this project has ${version}, and npm does not install their packages next to it. Use a TypeScript version in that range, or leave the plugin rules off.`,
    pluginsTypeScriptWarning: (version, range) => `The plugin rules need TypeScript ${range}, but this project has ${version}. init keeps your version, so some plugins may not work.`,
    doctorHeading: 'Project status',
    doctorFastHeading: 'Fast lint mode',
    doctorScriptDiffers: command => `differs from \`${command}\``,
    doctorConflict: conflict => `Conflict: ${conflict}`,
    doctorComponentsUnchecked: scripts => `This project has Vue, Svelte, or Astro files, but these package scripts do not check them: ${scripts}. Run \`please-style init\` to update the scripts.`,
    doctorComponentsGone: scripts => `These package scripts check Vue, Svelte, and Astro files: ${scripts}, but this project has none. Run \`please-style init\` to update the scripts.`,
    doctorDataUnchecked: (files, command) => `The lint script does not check these files: ${files}. Add \`${command}\` to it, or run \`please-style init\` to update the scripts.`,
    doctorPluginsOn: 'Plugin rules: on',
    doctorPluginsOff: 'Plugin rules: off',
    doctorPluginsUnknown: 'The installed @pleaseai/bun-lint-config does not list the packages of the plugin rules. Upgrade it to the latest version.',
    doctorDisableComments: 'Rule names in disable comments',
    doctorIgnoredNames: '`bun lint` ignores these rule names in disable comments. Use the new names:',
    doctorUselessNames: 'No disable comment works for these rules in JSON files, and `bun lint` reports the names as unknown. Delete them:',
    doctorYamlNames: 'ast-grep checks YAML files and does not read `eslint-disable` comments. Put the new comment on the line above the problem:',
    doctorCommentsUnchecked: reason => `The rule names in disable comments were not checked: ${reason}`,
    doctorNoRuleNames: cmd => `the installed @pleaseai/bun-lint-config does not have the names, or they cannot be read. Update it: ${cmd}`,
    doctorNoAstGrep: cmd => `ast-grep, which finds the comments, is not installed. Install it: ${cmd}`,
    doctorOk: 'OK',
    doctorMissing: 'missing',
    guideSymlink: path => `${path} is a symlink; replace it with a regular file or directory so guides are not written outside the project.`,
    doctorNotSelected: 'not selected (optional)',
    done: 'Done!',
    cancelled: 'Cancelled.',
    unknownCommand: cmd => `Unknown command: ${cmd}`,
    unexpectedArguments: args => `Unexpected arguments: ${args}`,
    optionBeforeCheck: option => `${option} is a check option; put it after \`check\` (please-style check ${option})`,
    deprecatedLangFlag: locale => `--lang ${locale} is deprecated; use --locale ${locale}. Use --lang to select programming languages.`,
    ignoredLangFlag: locale => `--lang ${locale} is deprecated and ignored because --locale is set; remove it. Use --lang to select programming languages.`,
    invalidLocaleFlag: value => `Unknown --locale value: "${value}". Use ko or en.`,
    invalidLangFlag: value => `Unknown --lang value: "${value}". Use a comma-separated list of: ${LANGUAGES.join(', ')}. To set the CLI locale, use --locale <ko|en>.`,
    selectLanguages: 'Select the languages for the AGENTS.md rules block',
    doctorLanguages: languages => `Detected languages: ${languages}`,
    doctorNoLanguages: 'Detected languages: none',
    doctorSelectedLanguages: languages => `Selected languages (--lang): ${languages}`,
    doctorAntislopMissing: pkg => `${pkg} (antislop): missing, antislop rules are off`,
    doctorAntislopInstall: cmd => `Install the missing antislop plugins: ${cmd}`,
    doctorAntislopOff: 'antislop: off (antislop: false in eslint.config)',
    antislopConfirm: (pkgs, cmd) => `Install ${pkgs} to turn antislop on? (${cmd})`,
    antislopNotInstalled: cmd => `antislop plugins are not installed. Install them with: ${cmd}`,
    antislopNextSteps: exec => nextSteps(exec, 'antislop is on. The new rules can fail on existing code, so run:', {
      fix: 'fix what can be fixed automatically',
      suppressAll: 'move the remaining violations into eslint-suppressions.json',
      prune: 'drop suppressions as you fix the violations',
    }),
    usage: `Usage:
  pleaseai-code-style <command> [options]

Commands:
  init       Interactive setup (select packages + write configs)
  update     Re-apply the AGENTS.md rules block and its guides
  doctor     Check current project status
  check      Check file names, test paths, and shared test helpers (see check --help)

Options:
  --yes, -y        Accept defaults, overwrite existing files
  --fast           init: set up the fast lint mode (bun lint, ast-grep, bun fmt)
  --plugins        init: in the fast mode, also run ESLint plugin rules (slower)
  --lang <list>    Languages for the rules block, comma-separated (default: detected)
  --locale <ko|en> Force CLI locale
  --help, -h       Show this message
  --version, -v    Print version`,
    checkUsage: `Usage:
  please-style check [path] [options]

Checks file names, test locations, and shared test helpers against the
ADR-0022 code-organization standard (layer 3). Structural rules (layer 2) run
separately with \`ast-grep scan\`.

Options:
  --json             Print findings as JSON
  --strict           Exit 1 when there is any finding (default: warn only, exit 0)
  --config <file>    Config file (default: <path>/code-organization.json)
  --help, -h         Show this message
  --version, -v      Print version

Exit codes: 0 ok or warnings only, 1 findings with --strict, 2 usage or config error, or a dependency that cannot be resolved when a file needs extraction.
`,
  },
  ko: {
    appTitle: 'PleaseAI code-style 설치',
    detectedPm: pm => `감지된 패키지 매니저: ${pm}`,
    selectTools: '설치하거나 업데이트할 항목을 선택하세요',
    alreadyInstalled: '(설치됨)',
    nothingSelected: '선택된 항목이 없어 종료합니다.',
    installing: '패키지 설치 중…',
    installFailed: '패키지 설치 실패. 네트워크를 확인하거나 수동으로 설치해주세요.',
    installDone: '패키지 설치 완료.',
    overwritePrompt: file => `${file}가 이미 존재합니다. 덮어쓸까요?`,
    skipped: file => `${file} 건너뜀`,
    created: file => `${file} 생성됨`,
    updated: file => `${file} 업데이트됨`,
    agentsBlockUpdated: 'AGENTS.md의 pleaseai-code-style 블록을 갱신했습니다.',
    astGrepPlugNPlay: 'Yarn Plug\'n\'Play는 node_modules를 만들지 않아 ast-grep이 node_modules/@pleaseai/ast-grep-config의 규칙을 읽을 수 없습니다. .yarnrc.yml에 `nodeLinker: node-modules`를 설정하고 yarn install 후 init을 다시 실행하세요.',
    editorconfigPlugNPlay: 'Yarn Plug\'n\'Play는 node_modules를 만들지 않아 node_modules/@pleaseai/editorconfig에서 .editorconfig를 복사하지 못했습니다. 다음 명령으로 복사하세요: yarn node -e "const fs = require(\'fs\'); fs.copyFileSync(require.resolve(\'@pleaseai/editorconfig/.editorconfig\'), \'.editorconfig\', fs.constants.COPYFILE_EXCL)"',
    bunLintPlugNPlay: 'Yarn Plug\'n\'Play는 node_modules를 만들지 않아 node_modules/@pleaseai/bun-lint-config에서 bunfig.toml을 만들지 못했습니다. .yarnrc.yml에 `nodeLinker: node-modules`를 설정하고 yarn install 후 init을 다시 실행하세요.',
    bunLintExistingSection: 'bunfig.toml의 @pleaseai/bun-lint-config 블록 밖에 이미 lint 설정이 있어 파일을 그대로 두었습니다. [lint] 테이블과 lint.* 키를 지운 뒤 init을 다시 실행하세요.',
    bunLintNextToEslint: '이 프로젝트는 ESLint도 사용합니다. eslint.config.* 파일이 있으면 `bun lint`는 그 설정을 읽고 그 위에 bunfig.toml의 [lint] 키를 적용하므로, 둘 중 하나만 사용하세요.',
    selectSetup: '린트와 포맷 구성을 선택하세요',
    setupEslint: 'ESLint (@pleaseai/eslint-config)',
    setupFast: '빠른 린트 모드 (ESLint 없이 bun lint, ast-grep, bun fmt)',
    leaveFastMode: '이 프로젝트는 빠른 린트 모드를 사용합니다. ESLint로 바꾸려면 bunfig.toml의 @pleaseai/bun-lint-config 블록과 package.json의 린트·포맷 스크립트를 지운 뒤 init을 다시 실행하세요.',
    fastStopped: '아직 빠른 린트 모드를 설정할 수 없습니다. 아무것도 설치하거나 바꾸지 않았습니다. 먼저 다음을 해결하세요:',
    fastNoPackageJson: 'package.json이 없습니다. 이 모드는 package.json에 패키지와 스크립트를 추가합니다.',
    fastPlugNPlay: 'Yarn Plug\'n\'Play는 node_modules를 만들지 않아 이 모드의 설정과 규칙을 읽을 수 없습니다. .yarnrc.yml에 `nodeLinker: node-modules`를 설정하고 yarn install을 실행하세요.',
    fastBunMissing: minimum => `PATH에 \`bun\`이 없습니다. Bun ${minimum} 이상을 설치하세요.`,
    fastBunBroken: minimum => `패키지 스크립트가 실행하는 \`bun\`이 시작되지 않습니다. node_modules의 \`bun\` 패키지라면 postinstall 스크립트를 실행하거나 패키지를 제거하세요. 그 외에는 Bun ${minimum} 이상을 다시 설치하세요.`,
    fastBunOld: (version, minimum) => `Bun ${version}은(는) 너무 오래된 버전이라 \`bun lint\`를 부르는 \`lint\` 스크립트를 끝없이 반복 실행합니다. Bun ${minimum} 이상을 설치하세요. 프로젝트 의존성에 \`bun\` 패키지가 있으면 \`PATH\`보다 먼저 쓰입니다.`,
    fastLintConflict: path => `${path}: \`bun lint\`가 이 설정도 읽습니다. 지우세요.`,
    fastFormatConflict: path => `${path}: \`bun fmt\`가 이 설정도 읽습니다. 지우세요.`,
    fastOwnLintSettings: 'bunfig.toml에 직접 추가한 lint 설정이 있습니다. [lint] 테이블과 lint.* 키를 지우세요. 설정이 끝나면 관리 블록 뒤에 [[lint.overrides]] 테이블로 원하는 규칙을 추가하세요.',
    fastOutdatedPackage: (name, files) => `설치된 ${name}에 다음 파일이 없습니다: ${files}. 최신 버전으로 올린 뒤 init을 다시 실행하세요.`,
    fastNoComponentSettings: '이 프로젝트에는 Vue, Svelte, Astro 파일이 있는데 설치된 @pleaseai/bun-lint-config에 이 파일들의 스크립트 설정이 없습니다. 최신 버전으로 올린 뒤 init을 다시 실행하세요.',
    fastStoppedAfterInstall: problem => `패키지는 설치했지만 설정을 쓰지 않았습니다. ${problem}`,
    fastFormatFailed: reason => `\`bun fmt\`가 bunfig.toml 설정을 포맷하지 못했습니다: ${reason}`,
    pluginsNeedFast: '--plugins는 빠른 린트 모드가 필요한데 이 프로젝트는 사용하지 않습니다. `init --fast --plugins`를 실행하세요. 아무것도 설치하거나 바꾸지 않았습니다.',
    pluginsConfirm: '플러그인 규칙을 켤까요? 남은 규칙 대부분을 ESLint 플러그인으로 검사하는 대신 패키지가 늘고 린트가 느려집니다.',
    pluginsFilesMissing: '설치된 @pleaseai/bun-lint-config에 lint-plugins.toml이나 pluginPackages 목록이 없어 설정을 쓰지 않았습니다. 최신 버전으로 올린 뒤 init을 다시 실행하세요.',
    pluginsUnresolved: packages => `플러그인 규칙의 다음 패키지를 이 디렉터리에서 찾을 수 없어 설정을 쓰지 않았습니다: ${packages}. 설치한 뒤 init을 다시 실행하세요.`,
    pluginsLeftover: packages => `플러그인 규칙을 껐습니다. 아무것도 삭제하지 않았습니다. 다음 패키지는 더 이상 필요 없을 수 있습니다: ${packages}`,
    pluginsRuleEntries: rules => `bunfig.toml의 관리 블록 밖에 플러그인 규칙이 남아 있습니다: ${rules}. bun lint가 이 항목에서 멈추므로 삭제하세요.`,
    pluginsTypeScriptStop: (version, range) => `설정을 쓰지 않았습니다. 플러그인 규칙에 필요한 TypeScript 버전 범위는 ${range}입니다. 이 프로젝트의 TypeScript 버전은 ${version}이며, npm은 이 버전과 함께 플러그인 패키지를 설치하지 않습니다. 범위 안의 TypeScript를 사용하거나 플러그인 규칙을 끄세요.`,
    pluginsTypeScriptWarning: (version, range) => `플러그인 규칙에 필요한 TypeScript 버전 범위는 ${range}이고, 이 프로젝트의 TypeScript 버전은 ${version}입니다. init은 이 버전을 유지하므로 일부 플러그인이 동작하지 않을 수 있습니다.`,
    doctorHeading: '프로젝트 상태',
    doctorFastHeading: '빠른 린트 모드',
    doctorScriptDiffers: command => `\`${command}\`와 다름`,
    doctorConflict: conflict => `충돌: ${conflict}`,
    doctorComponentsUnchecked: scripts => `이 프로젝트에는 Vue, Svelte, Astro 파일이 있지만 다음 package 스크립트가 검사하지 않습니다: ${scripts}. \`please-style init\`을 실행해 스크립트를 업데이트하세요.`,
    doctorComponentsGone: scripts => `다음 package 스크립트가 Vue, Svelte, Astro 파일을 검사하지만 이 프로젝트에는 해당 파일이 없습니다: ${scripts}. \`please-style init\`을 실행해 스크립트를 업데이트하세요.`,
    doctorDataUnchecked: (files, command) => `lint 스크립트가 다음 파일을 검사하지 않습니다: ${files}. 스크립트에 \`${command}\`를 추가하거나 \`please-style init\`을 실행해 스크립트를 업데이트하세요.`,
    doctorPluginsOn: '플러그인 규칙: 켜짐',
    doctorPluginsOff: '플러그인 규칙: 꺼짐',
    doctorPluginsUnknown: '설치된 @pleaseai/bun-lint-config에 플러그인 규칙의 패키지 목록이 없습니다. 최신 버전으로 올리세요.',
    doctorDisableComments: '비활성화 주석의 규칙 이름',
    doctorIgnoredNames: '`bun lint`가 비활성화 주석에서 다음 규칙 이름을 무시합니다. 새 이름을 사용하세요:',
    doctorUselessNames: 'JSON 파일에서는 다음 규칙을 주석으로 끌 수 없고, `bun lint`가 모르는 이름이라고 보고합니다. 이름을 지우세요:',
    doctorYamlNames: 'YAML 파일은 ast-grep이 검사하며, ast-grep은 `eslint-disable` 주석을 읽지 않습니다. 문제가 있는 줄 바로 위에 새 주석을 쓰세요:',
    doctorCommentsUnchecked: reason => `비활성화 주석의 규칙 이름을 검사하지 않았습니다. ${reason}`,
    doctorNoRuleNames: cmd => `설치된 @pleaseai/bun-lint-config에 규칙 이름 목록이 없거나 읽을 수 없습니다. 업데이트하세요: ${cmd}`,
    doctorNoAstGrep: cmd => `주석을 찾는 ast-grep이 설치되어 있지 않습니다. 설치하세요: ${cmd}`,
    doctorOk: '정상',
    doctorMissing: '없음',
    guideSymlink: path => `${path}이(가) 심볼릭 링크입니다. 가이드가 프로젝트 밖에 쓰이지 않도록 일반 파일이나 디렉터리로 바꾸세요.`,
    doctorNotSelected: '선택 안 함 (선택 사항)',
    done: '완료!',
    cancelled: '취소되었습니다.',
    unknownCommand: cmd => `알 수 없는 명령어: ${cmd}`,
    unexpectedArguments: args => `예상하지 못한 인자: ${args}`,
    optionBeforeCheck: option => `${option}는 check 옵션입니다. \`check\` 뒤에 쓰세요 (please-style check ${option})`,
    deprecatedLangFlag: locale => `--lang ${locale} 옵션은 더 이상 권장하지 않습니다. 대신 --locale ${locale} 옵션을 쓰세요. 프로그래밍 언어는 --lang으로 고르세요.`,
    ignoredLangFlag: locale => `--lang ${locale} 옵션은 더 이상 권장하지 않으며, --locale 옵션이 있어 무시합니다. 이 옵션을 지우세요. 프로그래밍 언어는 --lang으로 고르세요.`,
    invalidLocaleFlag: value => `알 수 없는 --locale 값: "${value}". ko 또는 en을 쓰세요.`,
    invalidLangFlag: value => `알 수 없는 --lang 값: "${value}". 쉼표로 구분한 목록으로 지정하세요: ${LANGUAGES.join(', ')}. CLI 로케일은 --locale <ko|en>으로 지정하세요.`,
    selectLanguages: 'AGENTS.md 룰 블록에 넣을 언어를 선택하세요',
    doctorLanguages: languages => `감지된 언어: ${languages}`,
    doctorNoLanguages: '감지된 언어: 없음',
    doctorSelectedLanguages: languages => `선택한 언어(--lang): ${languages}`,
    doctorAntislopMissing: pkg => `${pkg} (antislop): 없음, antislop 규칙이 꺼져 있습니다`,
    doctorAntislopInstall: cmd => `빠진 antislop 플러그인을 설치하세요: ${cmd}`,
    doctorAntislopOff: 'antislop: 꺼짐 (eslint.config의 antislop: false)',
    antislopConfirm: (pkgs, cmd) => `antislop을 켜려면 ${pkgs}을(를) 설치해야 합니다. 설치할까요? (${cmd})`,
    antislopNotInstalled: cmd => `antislop 플러그인을 설치하지 않았습니다. 다음 명령으로 설치하세요: ${cmd}`,
    antislopNextSteps: exec => nextSteps(exec, 'antislop을 켰습니다. 새 규칙 때문에 기존 코드에서 lint가 실패할 수 있으니 다음 순서로 실행하세요:', {
      fix: '자동으로 고칠 수 있는 위반 수정',
      suppressAll: '남은 위반을 eslint-suppressions.json으로 이동',
      prune: '위반을 고칠 때마다 억제 항목 정리',
    }),
    usage: `사용법:
  pleaseai-code-style <command> [options]

명령어:
  init       대화형 설치 (패키지 선택 + 설정 파일 생성)
  update     AGENTS.md 룰 블록과 가이드 다시 적용
  doctor     현재 프로젝트 상태 점검
  check      파일 이름, 테스트 경로, 공유 테스트 헬퍼 검사 (check --help 참고)

옵션:
  --yes, -y        기본값 수락, 기존 파일 덮어쓰기
  --fast           init: 빠른 린트 모드 설정 (bun lint, ast-grep, bun fmt)
  --plugins        init: 빠른 린트 모드에서 ESLint 플러그인 규칙도 실행 (느려짐)
  --lang <list>    룰 블록에 넣을 언어, 쉼표로 구분 (기본: 자동 감지)
  --locale <ko|en> CLI 로케일 강제 지정
  --help, -h       이 메시지 표시
  --version, -v    버전 출력`,
    checkUsage: `사용법:
  please-style check [path] [options]

파일 이름, 테스트 위치, 공유 테스트 헬퍼를 ADR-0022 code-organization 표준
(3층)에 맞춰 검사합니다. 구조 규칙(2층)은 \`ast-grep scan\`으로 따로
실행합니다.

옵션:
  --json             발견 사항을 JSON으로 출력
  --strict           발견 사항이 하나라도 있으면 exit 1 (기본: 경고만, exit 0)
  --config <file>    설정 파일 (기본: <path>/code-organization.json)
  --help, -h         이 메시지 표시
  --version, -v      버전 출력

종료 코드: 0 정상 또는 경고만, 1 --strict에서 발견 사항 있음, 2 사용법 또는 설정 오류, 또는 추출이 필요한 파일이 있는데 의존성을 찾을 수 없음.
`,
  },
}

export function detectLocale(override?: string): Locale {
  if (override === 'ko' || override === 'en') {
    return override
  }
  const env = process.env.LC_ALL || process.env.LANG || process.env.LC_MESSAGES || ''
  return env.toLowerCase().startsWith('ko') ? 'ko' : 'en'
}

type FlagValue = string | boolean | undefined

export interface LangWarning {
  kind: 'deprecated' | 'ignored'
  locale: Locale
}

export type LocaleFlags =
  | { kind: 'ok', locale: Locale, langWarning?: LangWarning }
  | { kind: 'invalid', locale: Locale, value: string }

function asLocale(value: FlagValue): Locale | undefined {
  return value === 'ko' || value === 'en' ? value : undefined
}

function flagText(value: FlagValue): string {
  return typeof value === 'string' ? value : ''
}

export function resolveLocaleFlags(flags: { locale?: FlagValue, lang?: FlagValue }): LocaleFlags {
  const fromLocale = asLocale(flags.locale)
  const fromLang = asLocale(flags.lang)
  const locale = fromLocale ?? fromLang ?? detectLocale()
  if (flags.locale !== undefined && fromLocale === undefined) {
    return { kind: 'invalid', locale, value: flagText(flags.locale) }
  }
  if (fromLang === undefined) {
    return { kind: 'ok', locale }
  }
  return { kind: 'ok', locale, langWarning: { kind: fromLocale === undefined ? 'deprecated' : 'ignored', locale: fromLang } }
}

let current: Locale = 'en'

export function setLocale(locale: Locale): void {
  current = locale
}

export function t<K extends keyof Messages>(key: K): Messages[K] {
  return messages[current][key]
}
