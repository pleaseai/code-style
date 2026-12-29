# @pleaseai/code-style

[English](./README.md) | 한국어

PleaseAI 프로젝트를 위한 공유 코드 스타일 설정 모노레포입니다. 외주, 오픈소스, 사내 프로젝트 모두에서 사용합니다.

전체 가이드는 [code-style 문서 사이트](https://code-style.pages.dev)에서 확인하세요.

## 패키지

| 패키지                                                    | 설명                                                                                                                 |
| --------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------- |
| [`@pleaseai/eslint-config`](./packages/eslint-config)     | PleaseAI 기본값이 적용된 `@antfu/eslint-config` 래퍼 ESLint flat config                                              |
| [`@pleaseai/prettier-config`](./packages/perttier-config) | 공유 Prettier 설정 (JSON)                                                                                            |
| [`@pleaseai/editorconfig`](./packages/editorconfig)       | 일관된 에디터 설정을 위한 공유 `.editorconfig`                                                                       |
| [`@pleaseai/ast-grep-config`](./packages/ast-grep-config) | 에이전트가 탐색하기 쉬운 코드 배치를 위한 ast-grep 규칙 (ADR-0022). 경로 검사기는 `please-style check`               |
| [`@pleaseai/bun-lint-config`](./packages/bun-lint-config) | `@pleaseai/eslint-config`의 규칙 가운데 `bun lint`가 네이티브로 실행하는 규칙을 담은 `bunfig.toml`의 `[lint]` 테이블 |

## `@pleaseai/eslint-config`

### eslint-config 설치

```sh
bun add -D @pleaseai/eslint-config eslint
```

### eslint-config 사용법

```ts
// eslint.config.ts
import pleaseai from '@pleaseai/eslint-config'

export default pleaseai()
```

커스텀 오버라이드:

```ts
import pleaseai from '@pleaseai/eslint-config'

export default pleaseai(
  {
    // 기본값 오버라이드 (typescript, stylistic, gitignore는 이미 설정되어 있음)
    vue: true,
  },
  // 추가 flat config 엔트리
  {
    rules: {
      'no-console': 'warn',
    },
  },
)
```

### eslint-config 기본값

- `stylistic`: `indent: 2`, `quotes: 'single'`, `semi: false`
- `typescript: true`
- `gitignore: true`

## `@pleaseai/ast-grep-config`

### ast-grep-config 설치

```sh
bun add -D @pleaseai/ast-grep-config "@ast-grep/cli@^0.51.4"
```

### ast-grep-config 사용법

```yaml
# sgconfig.yml
ruleDirs:
  - node_modules/@pleaseai/ast-grep-config/rules
```

```sh
bunx ast-grep scan
```

이 규칙들은 경고(warning)로 배포됩니다. 규칙 목록과 위반을 고치는 방법은 [ast-grep Config 가이드](https://code-style.pages.dev/ko/ast-grep-config)를 참고하세요.

## `@pleaseai/bun-lint-config`

```sh
bunx @pleaseai/code-style init   # bun-lint-config 선택
```

`init`은 `bun lint`(Bun 1.5.0 이상)용으로 패키지의 `lint.toml`을 `bunfig.toml`에 씁니다. 포함 범위와 직접 복사하는 방법은 [bun lint Config 가이드](https://code-style.pages.dev/ko/bun-lint-config)를 참고하세요.

## 빠른 린트 모드

```sh
bunx @pleaseai/code-style init --fast
```

ESLint와 Prettier 대신 `bun lint`, ast-grep, `bun fmt`를 설정합니다. Bun 1.5.0 이상이 필요하고, 훨씬 빠르지만 검사하는 규칙은 적습니다. 자세한 내용은 [빠른 린트 모드 가이드](https://code-style.pages.dev/ko/fast-lint-mode)를 참고하세요.

## 개발

로컬에서 저장소를 설정하고 빌드·린트하는 방법은 [CONTRIBUTING.md의 Getting started](./CONTRIBUTING.md#getting-started)(영문)를 따르세요.

### 릴리즈

릴리스는 Conventional Commits 기반으로 [release-please](https://github.com/googleapis/release-please)가 자동화하며, GitHub Actions가 provenance와 함께 npm에 배포합니다.
