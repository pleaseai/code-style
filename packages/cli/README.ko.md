# @pleaseai/code-style

[English](./README.md) | 한국어

PleaseAI의 공유 코드 스타일을 어떤 프로젝트에도 적용해 주는 CLI입니다.
eslint/prettier/editorconfig/ast-grep/bun-lint 패키지를 설치하고, AI 코딩 어시스턴트가
처음부터 린트를 통과하는 코드를 작성할 수 있도록 `AGENTS.md`의 규칙 블록을
관리합니다. `please-style check`로 파일 이름과 테스트 경로를 검사합니다.

[ultracite](https://github.com/haydenbleasel/ultracite)와 네이버페이의
[`@naverpay/code-style-cli`](https://github.com/NaverPayDev/code-style)에서 영감을 받았습니다.

## 사용법

프로젝트 루트에서 실행하세요. `package.json`은 필수가 아닙니다. 없는 프로젝트(Gradle,
pubspec, Cargo 전용)에서는 `init`이 AGENTS.md 블록과 가이드만 제공합니다:

```bash
bunx @pleaseai/code-style         # `init`과 동일
bunx @pleaseai/code-style init    # 대화형 설정
bunx @pleaseai/code-style init --fast  # ESLint 대신 빠른 린트 모드 설정
bunx @pleaseai/code-style update  # AGENTS.md 규칙 블록과 가이드 다시 적용
bunx @pleaseai/code-style doctor  # 현재 프로젝트 상태 확인
bunx @pleaseai/code-style check   # 파일 이름과 테스트 경로 검사 (ADR-0022)
```

`npx`, `pnpm dlx`, `yarn dlx`에서도 동일하게 동작합니다.

## 동작 방식

`init` 명령은 다음을 수행합니다:

1. 패키지 매니저를 자동 감지합니다 (lockfile 기준으로 bun → pnpm → yarn → npm).
2. `package.json`이 있는 프로젝트에서는 ESLint와 [빠른 린트 모드](#빠른-린트-모드) 가운데
   무엇을 설정할지 묻습니다. 빠른 린트 모드는 설치할 도구가 정해져 있습니다.
3. ESLint를 고르면 PleaseAI 코드 스타일 도구 목록을 체크박스 UI로 표시합니다. 이미 설치된
   항목은 `(installed)` / `(설치됨)`으로 표시됩니다.
4. 패키지를 dev dependency로 설치합니다.
5. 해당 설정 파일을 작성하거나 업데이트합니다.

### 지원 도구

| 도구            | npm 패키지                                   | 설정 파일                                       |
| --------------- | -------------------------------------------- | ----------------------------------------------- |
| eslint-config   | `@pleaseai/eslint-config`, `eslint`          | `eslint.config.mjs`                             |
| prettier-config | `@pleaseai/prettier-config`, `prettier`      | `package.json#prettier`                         |
| editorconfig    | `@pleaseai/editorconfig`                     | `.editorconfig` (`node_modules`에서 복사)       |
| agents-md       | -                                            | `AGENTS.md` (마커로 관리되는 블록)              |
| ast-grep        | `@pleaseai/ast-grep-config`, `@ast-grep/cli` | `sgconfig.yml`                                  |
| bun-lint-config | `@pleaseai/bun-lint-config`                  | `bunfig.toml`의 `[lint]` (마커로 관리되는 블록) |

`init --yes`는 **bun-lint-config**를 뺀 모든 도구를 적용합니다. `bun lint`는
ESLint에 더하는 도구가 아니라 ESLint를 대신하는 도구이므로, 대화형 `init`에서
직접 선택해야 합니다. `bun lint`는 Bun 1.5.0 이상이 필요합니다. 이미
[빠른 린트 모드](#빠른-린트-모드)를 쓰는 프로젝트에서 `init --yes`는
bun-lint-config를 포함해 모드를 갱신하며, ESLint·Prettier 도구는 설치하지 않습니다.

## 빠른 린트 모드

`init --fast`는 ESLint와 Prettier 없이 `bun lint`와 `ast-grep scan`으로 린트하고
`bun fmt`로 포맷하도록 설정합니다. 훨씬 빠르지만 검사하는 규칙은 적습니다.
**editorconfig**, **agents-md**, **ast-grep**, **bun-lint-config** 도구를 설치하고, 린트와
포맷 설정을 `bunfig.toml`의 관리 블록에 쓰고, `package.json`에 `lint`, `lint:fix`,
`format`, `format:check` 스크립트를 추가합니다.

- Bun 1.5.0 이상이 필요합니다. 더 오래된 Bun에서는 `lint` 스크립트가 자기 자신을 끝없이
  다시 부르므로, 팀과 CI의 버전을 고정하세요.
- Bun이 없거나 오래됐을 때, 프로젝트, 상위 디렉터리, 또는 git과 이 모드가 무시하지 않는 하위
  디렉터리에 ESLint·Prettier·Oxlint·Oxfmt 설정이 있을 때, `bunfig.toml`에 직접 넣은 lint
  설정이 있을 때, `package.json`이 없거나
  Yarn Plug'n'Play를 쓸 때는 아무것도 바꾸지 않고 멈춥니다.
- `init --fast --plugins`를 실행하면 `bun lint`가 ESLint 플러그인으로 실행하는 규칙
  122개도 켜고, 필요한 패키지를 설치합니다. 대신 린트가 느려집니다. 대화형 `init`에서
  아니요로 답할 때까지 계속 켜져 있습니다.
- `lint`는 중복 키나 없는 제목으로 가는 링크처럼 JSON, Markdown, YAML 파일에 있는 실수도
  찾습니다. `lint:fix`는 이 파일들을 바꾸지 않습니다.
- 프로젝트에 Vue, Svelte, Astro 파일이 있으면 린트 스크립트가 이 파일의 스크립트도
  검사하지만 템플릿은 검사하지 않습니다. 이런 파일을 처음 추가하거나 마지막 파일을 지운
  뒤에는 `init`을 다시 실행하세요.
- 직접 쓴 `[fmt]` 테이블과 블록 뒤의 `[[lint.overrides]]` 테이블은 그대로 둡니다.
- 나중에 `init`이나 `update`를 실행해도 이 모드가 유지되고, `doctor`가 구성 요소를 하나씩
  확인합니다.

CI 설정, ESLint에서 옮기는 방법, 빠지는 규칙, 측정한 시간은
[빠른 린트 모드 가이드](https://code-style.pages.dev/ko/fast-lint-mode)를 참고하세요.

## ast-grep 규칙

**ast-grep**을 선택하면 [`@pleaseai/ast-grep-config`](../ast-grep-config)와
`@ast-grep/cli`를 설치하고, ast-grep이 그 규칙을 쓰도록 `sgconfig.yml`을
작성합니다. 프로젝트는 아래 두 명령으로 검사하며, 둘 다 기본으로는 경고만
합니다.

```bash
bunx ast-grep scan                    # default export, 에러 파일 위치, in-source 테스트 등
bunx @pleaseai/code-style check       # 파일 이름, 테스트 경로, 공유 테스트 헬퍼
bunx @pleaseai/code-style check --strict   # 발견 사항이 있으면 exit 1 (위반을 없앤 뒤 CI용)
```

`ast-grep scan`의 모든 경고는 규칙의 slug와 수정 방법을 적은 README 경로를
함께 보여 줍니다. 구조 규칙은
[`@pleaseai/ast-grep-config` README](../ast-grep-config/README.ko.md)를
참고하세요. `please-style check`의 발견 사항은 slug를 보여 주며, 각 검사는
[`please-style check`](#please-style-check)에 설명되어 있습니다.

Yarn Plug'n'Play 프로젝트(프로젝트나 상위 워크스페이스 루트에 `.pnp.cjs` 또는
`.pnp.js` 파일이 있는 경우)에서는 `init`이 `sgconfig.yml`을 작성하지 않고
경고만 출력합니다. ast-grep은 디렉터리에서 규칙을 읽는데, Plug'n'Play는
패키지를 `node_modules` 없이 zip 아카이브로 보관하기 때문입니다. 규칙을
쓰려면 `.yarnrc.yml`에 `nodeLinker: node-modules`를 설정하고 `yarn install`을
실행한 뒤 `init`을 다시 실행하세요. 프로젝트 자체에
`node_modules/@pleaseai/ast-grep-config/rules`가 설치되어 있으면 상위 디렉터리가
Plug'n'Play여도 `sgconfig.yml`을 작성합니다.

**editorconfig** 도구도 마찬가지입니다. Plug'n'Play에서는 `init`이
`node_modules`에서 `.editorconfig`를 복사할 수 없으므로 파일을 건너뛰고, Yarn의
모듈 해석으로 복사하는 명령을 출력합니다.

```bash
yarn node -e "const fs = require('fs'); fs.copyFileSync(require.resolve('@pleaseai/editorconfig/.editorconfig'), '.editorconfig', fs.constants.COPYFILE_EXCL)"
```

**bun-lint-config** 도구는 [`@pleaseai/bun-lint-config`](../bun-lint-config)의
`[lint]` 테이블을 `bunfig.toml`의 `# >>> @pleaseai/bun-lint-config`와
`# <<< @pleaseai/bun-lint-config` 주석 사이에 씁니다. `init`은 이 블록만 갱신하고
파일의 나머지는 그대로 둡니다. 블록 밖에 이미 lint 설정이 있으면 `init`은 파일을
건드리지 않고 그 설정을 먼저 지우라고 안내합니다. `eslint.config.*` 파일이 있으면
`bun lint`는 그 설정을 읽고 그 위에 `[lint]` 키를 적용하므로, 둘을 함께 고르면
`init`이 경고합니다. 이미 `eslint.config.*` 파일이 있는 프로젝트에서도 경고합니다.
Plug'n'Play에서는 파일을 건너뜁니다. `.yarnrc.yml`에 `nodeLinker: node-modules`를
설정하고 `yarn install` 후 `init`을 다시 실행하세요.

`please-style check`는 Plug'n'Play에서도 동작합니다.
`@pleaseai/ast-grep-config`가 `preferUnplugged`를 설정해 두었으므로, Yarn이 이
패키지를 ast-grep이 읽을 수 있는 실제 디렉터리로 설치합니다.

## `please-style check`

`check`는
[ADR-0022](https://github.com/chatbot-pf/engineering-standards/blob/main/docs/adr/0022-agent-navigable-code-organization-standard.md)의
3층 경로 검사기로, ast-grep이 보지 못하는 것(파일 이름, 테스트 경로, 헬퍼 공유
여부)을 맡습니다. [`@pleaseai/ast-grep-config`](../ast-grep-config)에 들어 있는
추출 규칙을 `@ast-grep/cli`의 `ast-grep` 바이너리로 실행합니다. 추출 규칙은
`check` 내부 구현이라 이 CLI의 코드와 맞아야 하므로, CLI가 일반 의존성으로 가진
`@pleaseai/ast-grep-config`에서 가져옵니다. 검사하는 프로젝트의 사본은 CLI 쪽을
찾지 못할 때만 씁니다(프로젝트의 사본은 `sgconfig.yml`이 가리키는 lint
`rules/`를 위한 것입니다). 바이너리는 검사하는 프로젝트에서 먼저 찾으므로
프로젝트가 고정한 ast-grep 버전이 우선하고, 없으면 CLI 자신의 설치에서 찾습니다.
`@ast-grep/cli`는 이 패키지의 선택적 peer dependency이므로 프로젝트에
설치하세요. `init`의 **ast-grep** 도구가 설치해 줍니다.

```bash
bun add -D @pleaseai/ast-grep-config "@ast-grep/cli@^0.45.3"
```

```bash
bunx @pleaseai/code-style check            # 현재 디렉터리 검사
bunx @pleaseai/code-style check packages/  # 하위 디렉터리 검사
bunx @pleaseai/code-style check --json     # 기계가 읽는 출력
bunx @pleaseai/code-style check --strict   # 발견 사항이 하나라도 있으면 exit 1
```

| 플래그            | 설명                                                                                                                  |
| ----------------- | --------------------------------------------------------------------------------------------------------------------- |
| `[path]`          | 검사할 디렉터리 (기본값: 현재 디렉터리)                                                                               |
| `--json`          | 결과를 JSON(`root`, `findings`, `notices`)으로 출력                                                                   |
| `--strict`        | 발견 사항이 하나라도 있으면 exit 1 (기본: 경고만)                                                                     |
| `--config <file>` | 설정 파일 (기본값: 둘러싼 프로젝트 루트의 `code-organization.json`, 위쪽에 프로젝트 표지 파일이 없으면 `<path>`의 것) |
| `--help`, `-h`    | `check` 사용법 출력                                                                                                   |

| 종료 코드 | 의미                                                                                                                            |
| --------- | ------------------------------------------------------------------------------------------------------------------------------- |
| `0`       | 발견 사항 없음, 또는 경고만 있음(기본)                                                                                          |
| `1`       | `--strict`에서 발견 사항 있음                                                                                                   |
| `2`       | 사용법 오류, 설정 오류, 또는 추출이 필요한 파일이 있는데 `@ast-grep/cli`를 찾지 못함 (맞는 소스가 없는 트리는 추출이 필요 없음) |

검사 내용은 다음과 같습니다.

- **`code-filename-matches-primary-symbol`**(TypeScript, Dart): 공개 심볼이
  정확히 하나인 파일은 그 이름을 따라야 합니다. TypeScript는 kebab-case,
  Dart는 snake_case로 비교합니다. `errors.ts`/`errors.dart`, `index.ts`, 설정
  파일, 테스트 파일, `part of` 파일, Dart 생성 파일은 제외합니다. Kotlin과
  Java는 ktlint `standard:filename`과 javac가 맡습니다.
- **`test-path-derivable-from-source`**:
  - TypeScript: `src/foo/bar.ts` ↔ `test/foo/bar.test.ts`(`tests/`,
    `.spec.ts`도 허용). 소스 루트가 하나면 루트 이름을 빼고, 여럿이면(Nuxt 4의
    `app/`, `server/`, `shared/`) 남깁니다. 예:
    `server/utils/db.ts` ↔ `test/unit/server/utils/db.test.ts`.
  - Dart: `lib/a/b.dart` ↔ `test/a/b_test.dart`.
  - Kotlin/Java: `src/main/kotlin/…/Foo.kt` ↔ `src/test/kotlin/…/FooTest.kt`
    (`java`도 같음).
  - Kotlin Multiplatform: `src/<target>Test/kotlin/…/FooTest.kt` ↔
    `src/<any>Main/kotlin/…/Foo.kt`(`commonTest` ↔ `commonMain`이며,
    `iosTest`는 중간 소스 셋인 `appleMain`의 코드도 대상으로 삼을 수 있습니다).
    `src/commonMain/kotlin/`이 있거나, `src/<name>Main/kotlin/` 셋은 있지만
    `src/main|test|testFixtures/kotlin/`이 없는 모듈이 대상입니다. 같은 셋의
    `java/` 소스도 대상으로 삼습니다. `androidInstrumentedTest`,
    `androidAndroidTest`, `integrationTest`는 검사하지 않습니다. 헬퍼 검사는
    멀티플랫폼 모듈을 건너뜁니다(`src/testFixtures/`가 없기 때문입니다).
  - 테스트 루트 바로 아래의 환경 구간은 닫힌 목록 `unit`, `nuxt`, `browser`,
    `e2e`에 있을 때만 인정합니다. 첫 구간이 목록에 있으면 환경 구간으로도,
    미러 경로의 일부로도 해석해 봅니다. `e2e/` 아래 테스트는 경로를 유도하지
    않습니다.
  - 보고 대상은 대상 소스가 없는 테스트(고아 테스트)와 테스트 루트 밖의 테스트
    파일입니다. 테스트가 없는 소스는 보고하지 않습니다.
  - Rust: 통합 테스트는 Cargo가 찾는 위치에 있어야 합니다.
    `cargo metadata --no-deps --format-version 1`을 읽고 `mod` 선언을 따라가,
    Cargo가 컴파일하지 않는 `tests/**/*.rs` 파일(`tests/common/`과
    `tests/<name>/main.rs` 대상의 하위 모듈은 제외)과 어떤 `mod` 선언도 닿지
    않는 `#[test]` 파일(`#[cfg_attr(…, test)]`로 붙인 테스트 속성 포함)을
    보고합니다. `cargo`가 없으면 알림을 남기고 Rust를
    건너뜁니다.
- **`test-helpers-in-dedicated-location`**: 지정 위치 밖에서 선언된 헬퍼
  후보(`mock*`, `createMock*`, `fake*`, `stub*`)는 둘 이상의 테스트 파일이
  import할 때만 보고합니다. 지정 위치는 `<테스트 루트>/test-utils/`(TypeScript),
  `test/helpers/`(Dart), `src/testFixtures/`(Kotlin/Java Gradle test fixtures),
  `tests/common/`(Rust, `common` 밖 모듈을 둘 이상의 test 대상이 불러오면 보고)
  입니다.

### 설정

둘러싼 프로젝트 루트(`[path]`의 스캔 루트, 위쪽에 프로젝트 표지 파일이 없으면
검사하는 디렉터리 자체) 또는 패키지 디렉터리(루트 설정에 더해짐)에 선택적으로
`code-organization.json`을 둘 수 있습니다. 설정은 이름을 **추가**만 할 수
있습니다. 하위 디렉터리를 검사할 때는 그 경로에 걸친 패키지(그 디렉터리를
감싸거나 그 안에 있는 패키지)의 설정만 읽으므로, 관계없는 형제 패키지의 설정이
깨져 있어도 검사가 실패하지 않습니다. 테스트를 소스 옆에 두거나 검사를 끄는
옵션은 없습니다.

```json
{
  "sourceRoots": ["lib"],
  "envSegments": ["integration"]
}
```

| 키            | 효과                                                                                                                                   |
| ------------- | -------------------------------------------------------------------------------------------------------------------------------------- |
| `sourceRoots` | TypeScript 소스 루트 추가. 예: `srcDir`를 바꾼 Nuxt 프로젝트. 루트를 추가하면 루트가 여럿이 되므로 테스트 경로에 루트 이름이 남습니다. |
| `envSegments` | 테스트 루트 바로 아래에 둘 수 있는 환경 구간 이름 추가.                                                                                |

다른 위치의 설정 파일은 `--config <file>`로 지정합니다.

### 테스트를 옮길 때

`test-path-derivable-from-source`에 맞춰 테스트를 옮겼다면 옮기기 전후에 테스트
러너가 찾은 테스트 목록을 비교하세요(`vitest list`, `cargo test -- --list`).
러너는 테스트를 찾지 못해도 성공으로 끝나므로 종료 코드만으로는 빠진 테스트를
잡지 못합니다.

## `AGENTS.md` 블록

`AGENTS.md`에서 CLI는 아래 마커 사이의 내용만 관리합니다. 나머지 내용은
사용자의 것이며 그대로 보존됩니다:

```md
<!-- pleaseai-code-style:start -->
...관리되는 내용...
<!-- pleaseai-code-style:end -->
```

`@pleaseai/code-style`을 업그레이드한 뒤에는 `pleaseai-code-style update`를
다시 실행하면 이 블록과 블록이 가리키는 가이드를 새로고침할 수 있습니다. 전체 규칙은 언어별로 나뉘어 프로젝트에
복사되므로 `node_modules` 없이도 어떤 프로젝트에서나 읽을 수 있습니다.
`.agents/code-style/general.md`(모든 언어)를 먼저 읽고, 사용하는 언어의 가이드를 읽으세요
(예: TypeScript·JavaScript는 `.agents/code-style/typescript.md`). 각색한 가이드의 출처 표기는
`NOTICE.md`와 `LICENSE-Apache-2.0.txt`에 있습니다. `.agents/code-style/`은 커밋하세요.
`init`과 `update`가 이 디렉터리를 다시 쓰며 파일을 덮어쓰고, 더 이상 선택하지 않은 언어의
가이드는 삭제합니다(디렉터리의 다른 파일은 건드리지 않습니다). `doctor`는 블록이 가리키는
가이드가 모두 있는지 확인합니다.

## antislop 플러그인

`@pleaseai/eslint-config`는 `eslint-plugin-slop`과 `eslint-plugin-sonarjs`가 설치되어 있으면
antislop을 켭니다. `init`이 두 플러그인을 설치하며, 기존 프로젝트에서는 다음과 같이 동작합니다.

- `doctor`는 플러그인별로 `정상` 또는 `없음, antislop 규칙이 꺼져 있습니다`를 보여 주고,
  감지한 패키지 매니저의 설치 명령을 함께 출력합니다. `@pleaseai/eslint-config`나 `package.json`이
  없으면 플러그인에 대해 아무것도 출력하지 않습니다.
- `update`는 AGENTS.md 블록을 갱신한 뒤 빠진 플러그인을 설치할지 묻습니다. 대화형으로 실행하면
  먼저 확인하고(기본값: 예), `--yes`를 주면 묻지 않고 설치하며, TTY가 없으면 명령만 출력합니다.
  pnpm workspace 루트에서는 `pnpm add -D -w`로 설치합니다. 설치에 실패하면 0이 아닌 코드로 종료합니다.
- 설치가 끝나면 `update`가 기존 코드를 위한 다음 단계를 안내합니다. ESLint는 프로젝트의 패키지
  매니저(`bunx`, `pnpm exec`, `yarn`, `npx`)로 실행합니다. `eslint . --fix`를 실행하고,
  남은 위반은 `eslint . --suppress-all`로 `eslint-suppressions.json`(ESLint 벌크 억제)에 옮기며,
  위반을 고칠 때마다 `eslint . --prune-suppressions`를 실행합니다.
- `eslint.config.*`에 `antislop: false`가 있는 프로젝트에서는 `doctor`가 플러그인 줄 대신
  `antislop: off`를 출력하고, `update`는 설치를 제안하지 않습니다. `antislop: { slop: false }`나
  `{ sonarjs: false }`는 해당 플러그인만 두 명령에서 뺍니다. 단순 텍스트 검색이라 계산해서 만든 값은
  감지하지 못합니다.

## 옵션

| 플래그              | 설명                                                                                                                            |
| ------------------- | ------------------------------------------------------------------------------------------------------------------------------- |
| `--yes`, `-y`       | 기본값(opt-in인 bun-lint-config를 뺀 모든 도구, 빠른 린트 모드 프로젝트는 그 모드 유지)을 수락하고 기존 파일을 확인 없이 덮어씀 |
| `--fast`            | `init` 전용: 묻지 않고 [빠른 린트 모드](#빠른-린트-모드)를 설정                                                                 |
| `--plugins`         | `init` 전용: [빠른 린트 모드](#빠른-린트-모드)에서 ESLint 플러그인의 규칙도 실행                                                |
| `--lang <list>`     | AGENTS.md 룰 블록에 넣을 언어, 쉼표로 구분 (`init`/`doctor`: 자동 감지, `update`: 블록에 이미 있는 언어, 아래 참고)             |
| `--locale <ko\|en>` | CLI 언어 강제 지정 (기본값은 `$LANG`)                                                                                           |
| `--help`, `-h`      | 도움말 출력                                                                                                                     |
| `--version`, `-v`   | 버전 출력                                                                                                                       |

## 언어

`--lang <list>`는 AGENTS.md 룰 블록이 가리킬 프로그래밍 언어를 고릅니다. 예:
`--lang typescript,dart`. 지원 값은 `typescript`, `dart`, `rust`, `java`, `go`,
`python`, `ruby`, `csharp`, `html-css`입니다. 옵션이 없으면 `init`이 프로젝트 루트의
마커 파일로 언어를 감지합니다. `package.json` 또는 `tsconfig.json`(typescript),
`pubspec.yaml`(dart), `Cargo.toml`(rust), `build.gradle`, `build.gradle.kts`,
`pom.xml`(java), `go.mod`(go), `pyproject.toml`(python)이 해당합니다. 대화형 `init`은
감지된 목록을 조정할 수 있게 합니다. `update`는 `--lang`을 주지 않으면 기존 블록이
가리키는 언어를 유지합니다. 알 수 없는 `--lang` 값은 지원하는 언어 목록과 함께 오류로
종료합니다(종료 코드 1). `doctor`는 감지된 언어를 보여줍니다.

## 현지화

CLI는 `LC_ALL` / `LANG` / `LC_MESSAGES`에서 locale을 자동 감지하며, 현재 한국어와
영어 메시지를 제공합니다. `--locale ko` 또는 `--locale en`으로 강제 지정할 수 있습니다.

`--lang ko`와 `--lang en`은 사용 중단된 로케일 별칭입니다. 당분간은 로케일을 지정하며
사용 중단 경고를 출력하고, 언어는 선택하지 않습니다. `--lang ko|en`과 `--locale`을
함께 주면 `--locale`이 우선합니다. 지원하지 않는 `--locale` 값도 오류로
종료합니다(종료 코드 1).

## 라이선스

MIT
