# @pleaseai/bun-lint-config

[English](./README.md) | 한국어

[`@pleaseai/eslint-config`](../eslint-config)의 규칙 가운데
[`bun lint`](https://bun.com/docs/lint)가 네이티브로 실행하는 규칙을
`bunfig.toml`의 `[lint]` 테이블로 제공합니다. 이 패키지에는 복사해서 쓰는
설정 파일이 다섯 개 있습니다.

| 파일                | 테이블               | 용도                                                                           |
| ------------------- | -------------------- | ------------------------------------------------------------------------------ |
| `lint.toml`         | `[lint]`             | `bun fmt` 없이 린트만 할 때                                                    |
| `lint-fmt.toml`     | `[lint]`             | `bun fmt`로 포맷하는 프로젝트에서 `lint.toml` 대신                             |
| `lint-plugins.toml` | `[lint]`             | `lint-fmt.toml` 대신 써서 [ESLint 플러그인의 규칙](#플러그인-규칙)도 실행할 때 |
| `strict.toml`       | `[[lint.overrides]]` | 위 파일 뒤에 덧붙여 [strict 규칙](#strict-규칙)을 켤 때                        |
| `fmt.toml`          | `[fmt]`              | `lint-fmt.toml`이나 `lint-plugins.toml`과 함께 쓰는 `bun fmt` 설정             |

`data.config.mjs`와 `data.toml`은 복사하지 않습니다. 빠른 린트 모드가 설치된 패키지에서
바로 실행해 [JSON과 Markdown 파일](#json과-markdown-파일)을 검사합니다.

`rule-names.json`은 `bunfig.toml`에 넣는 파일이 아닙니다. `please-style doctor`가
[주석에 남은 예전 규칙 이름](#주석에-남은-예전-규칙-이름)을 찾을 때 읽습니다.

표의 린트 설정 파일과 `rule-names.json`은 ESLint 설정에서 생성하며, 그 안의 내용은
손으로 작성하지 않습니다.

`bun lint`는 Bun 1.5.0 이상이 필요합니다. bunfig.toml에는 `extends`가
없으므로 테이블을 프로젝트의 `bunfig.toml`에 복사해서 씁니다.

## 주석에 남은 예전 규칙 이름

`bun lint`는 `eslint-disable`, `eslint-disable-line`, `eslint-disable-next-line`,
`eslint-enable` 주석을 읽지만, 모르는 규칙 이름은 아무 메시지 없이 무시합니다.
Bun에서 쓰는 이름이 `@pleaseai/eslint-config`와 다른 규칙이 있습니다. `ts/*`는
`@typescript-eslint/*`, `test/*`는 `vitest/*`, `next/*`는 `@next/next/*`이고,
`antfu/no-top-level-await`가 `n/no-top-level-await`로 바뀐 것처럼 개별 규칙도 몇 개
있습니다. 전체 목록은 `rule-names.json`에 있습니다.

JSON 파일에서는 `bun lint`가 모르는 이름을 오류로 보고합니다. `jsonc/no-dupe-keys`는
`json/no-duplicate-keys`로 바꾸고, 다른 `jsonc/*` 규칙은 주석으로 끌 수 없으므로 이름을
지우세요. YAML 파일은 ast-grep이 검사하며 `# ast-grep-ignore`를 읽습니다.

빠른 린트 모드 프로젝트에서는 `please-style doctor`가 예전 이름을 파일, 줄, 새
이름과 함께 보여 줍니다. 이름 표와 `doctor`가 찾지 못하는 것은
[가이드](https://code-style.pages.dev/ko/fast-lint-mode#주석의-규칙-이름-바꾸기)에
있습니다. `quality/*` 규칙은 ast-grep이 실행하므로 `ast-grep scan`이 출력하는 규칙
ID로 `// ast-grep-ignore`를 쓰세요.

## 포함 범위

`lint.toml`은
`pleaseai({ canonicalPluginNames: true, typescript: true, vue: false, gitignore: false, isInEditor: false })`에서
생성합니다. `canonicalPluginNames`는 typescript-eslint 규칙 이름을 Bun이
실행하는 이름(`@typescript-eslint/*`)으로 맞춥니다.
생성기는 다음을 유지합니다.

- Bun에 내장된 규칙: ESLint 코어, `@typescript-eslint`, `unicorn`, `import`,
  `node`(`eslint-plugin-n`)와 그 옵션
- ESLint 설정의 파일 범위: TypeScript 파일, 테스트, 스크립트, `.d.ts`, 설정 파일
  등에 대한 `[[lint.overrides]]`
- 전역 ignore: `ignorePatterns`
- 이름은 다르지만 네이티브 대응 규칙이 있는 규칙: 대응 규칙으로 매핑(아래 참고)

다음은 포함하지 않습니다.

- Bun이 네이티브로 실행하지 않는 플러그인(아래에서 매핑한 규칙 제외):
  stylistic(`style/*`), `regexp`, `jsdoc`, `antfu`, `perfectionist`,
  `unused-imports`, `eslint-comments`, `command`, `e18e`. `bun fmt`를 쓰는
  프로젝트에서는 [`lint-plugins.toml`](#플러그인-규칙)이 이 규칙을 대부분 추가합니다
- JSON, YAML, TOML, Markdown. `bun lint`는 이 설정으로 이 파일들을 검사하지 않습니다.
  [JSON과 Markdown 파일](#json과-markdown-파일)을 참고하세요
- Vue, Svelte, Astro 파일. 이 파일의 스크립트는 `lint-fmt.toml`과 `lint-plugins.toml`이
  맡습니다. [Vue, Svelte, Astro 파일](#vue-svelte-astro-파일)을 참고하세요
- 포매팅. `bun fmt`가 맡습니다. [`bun fmt`로 포맷하기](#bun-fmt로-포맷하기)를
  참고하세요.

`off` 설정은 Bun에서 기본으로 켜진 규칙이나 앞선 테이블이 켠 규칙을 끄는 경우에만
기록합니다.

`@pleaseai/eslint-config`가 켜지 않는 규칙이라도 Bun이 기본으로 켜는 규칙은
그대로 켜져 있습니다. ESLint 코어 규칙 14개(`no-constant-condition`,
`for-direction`, `no-useless-escape`, `no-unsafe-optional-chaining` 등),
`bun:test`를 import하는 파일의 `bun:test` 규칙, `react`가 의존성에 있을 때의
React 규칙이 그렇습니다. 그래서 `bun lint`는 ESLint보다 조금 더 많이 보고할 수
있습니다.

### 매핑한 규칙

`src/rule-map.ts`는 `bun lint`에 같은 이름의 네이티브 규칙이 없지만 같은 일을 하는
네이티브 규칙이 있는 경우, 그 규칙으로 매핑합니다. 생성기는 심각도, 옵션, 파일 범위를
그대로 두고 네이티브 이름으로 기록합니다.

- antfu의 `test/*`(vitest) 규칙을 `vitest/*`로: `consistent-test-it`,
  `no-focused-tests`, `no-identical-title`, `no-import-node-test`,
  `prefer-hooks-in-order`, `prefer-lowercase-title`
- `unused-imports/no-unused-vars`를 `@typescript-eslint/no-unused-vars`로
- `style/jsx-*` 규칙을 `react/jsx-*`로: `closing-bracket-location`,
  `closing-tag-location`, `curly-brace-presence`, `curly-newline`,
  `curly-spacing`, `equals-spacing`, `first-prop-new-line`, `indent-props`,
  `max-props-per-line`, `one-expression-per-line`, `tag-spacing`
- `antfu/no-top-level-await`를 `n/no-top-level-await`로
- `e18e/prefer-array-some`, `prefer-date-now`, `prefer-regex-test`,
  `prefer-object-has-own`을 각각 `unicorn/prefer-array-some`,
  `unicorn/prefer-date-now`, `unicorn/prefer-regexp-test`,
  `prefer-object-has-own`으로

매핑한 규칙이 대상 규칙을 소유합니다. 대상 규칙에 대한 ESLint 설정의 자체 항목은
버리고(예: TypeScript 파일에서 `@typescript-eslint/no-unused-vars`를 끄는 항목),
그 항목 중 `off`가 아닌 것이 있으면 생성기가 실패합니다. `jsx-wrap-multilines`는
Bun이 `propertyValue` 옵션을 거부하므로 매핑하지 않습니다.

`src/rule-map.ts`는 네이티브 규칙이 다르게 쓰는 옵션 값도 바꿉니다. `import/*`는
`eslint-plugin-import-lite`에서 오므로, `import/consistent-type-specifier-style`의
`top-level`과 `inline`은 네이티브 값인 `prefer-top-level`과 `prefer-inline`으로 씁니다.

매핑한 규칙은 ESLint 규칙과 비슷하지만 똑같지는 않습니다.

- vitest 규칙은 `vitest`에서 import하는 파일에서 동작합니다. `bun:test`를 import하는
  파일에서는 Bun이 자체 `bun:test` 규칙을 실행합니다.
- 보고 위치(열)가 다를 수 있습니다. `no-import-node-test`는 모듈 이름,
  `no-identical-title`은 제목, `prefer-array-some`은 `filter`,
  `prefer-regexp-test`는 정규식을 가리킵니다.
- Bun은 `no-unused-vars`와 `@typescript-eslint/no-unused-vars`를 하나의 규칙으로
  실행하므로, 매핑한 `unused-imports/no-unused-vars`가 `no-unused-vars`도 소유하고
  모든 파일에서 그 옵션이 적용됩니다. ESLint가 JavaScript 파일에서 함께 실행하는
  코어 규칙은 쓰지 않습니다.
- `react/jsx-*` 규칙은 설정이 명시적으로 켜므로 `react`가 의존성에 없어도
  실행됩니다.

## 사용법

### `please-style`로 적용

```bash
bunx @pleaseai/code-style init   # bun-lint-config 선택
```

`init`은 이 패키지를 설치하고 `lint.toml`을 `bunfig.toml`의
`# >>> @pleaseai/bun-lint-config`와 `# <<< @pleaseai/bun-lint-config` 주석 사이에
씁니다. 업그레이드한 뒤 `init`을 다시 실행하면 블록이 갱신되고, `bunfig.toml`의
나머지는 그대로 유지됩니다. 블록 밖에 이미 lint 설정이 있으면 `init`은 파일을
건드리지 않고 그 설정을 먼저 지우라고 안내합니다.

### 직접 복사

```bash
bun add -D @pleaseai/bun-lint-config
cat node_modules/@pleaseai/bun-lint-config/lint.toml >> bunfig.toml
```

테이블은 `bunfig.toml`의 맨 끝에 두세요. 테이블 뒤에 오는 키는 마지막 테이블에
속하게 됩니다. 업그레이드한 뒤에는 전에 복사한 테이블을 먼저 지우세요.
그런 다음 파일을 다시 복사하거나, `please-style init`을 실행해 블록을 관리하게 하세요.

`bun --config=node_modules/@pleaseai/bun-lint-config/lint.toml lint`는 같은 방법이
아닙니다. `--config`는 `bunfig.toml`에 더하는 것이 아니라 `bunfig.toml`을
대신하므로, bunfig의 나머지 설정을 읽지 않습니다.

### `bun lint` 실행

- `package.json`에 `lint` 스크립트가 있으면 `bun lint`가 그 스크립트를 실행합니다.
  `bun lint --no-script`로 실행하세요. 실행하는 사람이 모두 Bun 1.5.0 이상을 쓴다면
  스크립트를 `bun lint`로 바꿔도 됩니다. 더 오래된 Bun에서는 이 스크립트가 자기 자신을
  끝없이 다시 부릅니다.
- `eslint.config.*` 파일과 함께 쓰지 마세요. ESLint 설정이 있으면 `bun lint`는 그
  설정을 읽고 그 위에 `[lint]` 키를 적용하므로, 둘 중 하나만 사용하세요.

## `bun fmt`로 포맷하기

`please-style init --fast`는 두 파일을 ast-grep 규칙, `package.json` 스크립트와 함께
설정하고, 다시 실행하면 갱신합니다.

```bash
bunx @pleaseai/code-style init --fast
```

이 구성은 [빠른 린트 모드 가이드](https://code-style.pages.dev/ko/fast-lint-mode)에서
설명합니다. 아래에서는 파일을 직접 복사하는 방법과 각 설정의 동작을 설명합니다.

먼저 기존 설정을 정리합니다.

- `bunfig.toml`에서 `lint`와 `fmt` 설정을 모두 지우세요. `lint.toml`의 테이블,
  `please-style init`이 쓴 블록, `[fmt]` 테이블, `lint.rules.curly` 같은 키가 모두
  해당합니다. TOML은 같은 테이블을 두 번 쓸 수 없습니다. 직접 추가한 설정이 있으면
  다음 단계에서 쓸 수 있게 따로 적어 두세요.
- ESLint나 Prettier 설정이 있으면
  [Prettier 설정이 이미 있는 경우](#prettier-설정이-이미-있는-경우)와
  [ESLint를 이미 쓰는 경우](#eslint를-이미-쓰는-경우)를 읽으세요.

그런 다음 두 파일을 `bunfig.toml`에 복사합니다.

```bash
bun add -D @pleaseai/bun-lint-config
cat node_modules/@pleaseai/bun-lint-config/fmt.toml node_modules/@pleaseai/bun-lint-config/lint-fmt.toml >> bunfig.toml
```

따로 적어 둔 설정이 있으면 처음 포맷하기 전에 지금 다시 넣으세요.

- `[fmt]` 옵션은 복사한 테이블에서 바꾸고, `ignorePatterns`는 복사한 목록에
  덧붙이세요.
- [`lint-fmt.toml`에서 뺀 규칙](#lint-fmttoml에서-뺀-규칙)은 다시 켜지 마세요.
- 그 밖의 `[lint.rules]` 설정은 복사한 `[lint.rules]` 테이블에 넣고,
  `[[lint.overrides]]` 블록은 `bunfig.toml` 맨 끝에 넣으세요.
- 복사한 override는 자신이 적용되는 파일에서 `[lint.rules]`보다 우선합니다. 그
  override가 정한 규칙을 바꾸려면, 바꿀 파일만 지정한 override를 맨 끝에
  추가하세요.

  ```toml
  [[lint.overrides]]
  files = [ "**/*.{,[cm]}[jt]s{,x}" ]

  [lint.overrides.rules]
  "unicorn/error-message" = "off"
  ```

포맷과 lint를 실행합니다.

```bash
bun fmt --no-script
bun lint --no-script
```

첫 lint 자동 수정 전에, `super`를 쓰는 메서드에 `object-shorthand` 보고가 있는지
확인하세요. `'user-created'() {}`처럼 메서드 이름이 문자열이면 자동 수정이 그 메서드를
깨뜨립니다. ESLint에서도 마찬가지입니다. 이름을 상수로 빼고 `[userCreated]() {}`로
쓰세요. 그런 다음 자동 수정을 실행하고 다시 포맷합니다.

```bash
bun lint --no-script --fix
bun fmt --no-script
```

`--no-script`를 붙이면 `package.json`에 `lint`나 `fmt` 스크립트가 있어도 Bun의 명령이
실행됩니다.

`init`과 `doctor`는 직접 복사한 테이블을 알아보지 못합니다. `init --fast`는 그 테이블을
먼저 지우라고 안내하고, `doctor`는 관리 블록이 없다고 표시합니다.

### 스타일

`bun fmt`는 Prettier를 따릅니다. `fmt.toml`은 `@pleaseai/eslint-config`에 가장
가까운 옵션을 씁니다. 2칸 들여쓰기, 작은따옴표, 세미콜론 없음, 120자 기준 줄바꿈,
매개변수가 하나인 화살표 함수의 괄호 생략, import 정렬, `package.json`의 키 정렬입니다. 줄이 바뀌는 곳의
연산자는 줄 앞에 둡니다. `CHANGELOG.md`처럼 `lint-fmt.toml`이 건너뛰는 생성 파일은
`fmt.toml`도 건너뜁니다.

ESLint 설정과 다른 점 가운데 옵션이 없는 것도 있습니다. `} else {`를 한 줄에 쓰고,
타입 멤버 사이에 `;`를 넣고, `'`가 들어 있는 문자열은 큰따옴표로 감싸고, 블록 본문이
있는 화살표 함수도 매개변수가 하나면 괄호를 생략합니다.

`fmt.toml`은 객체 키 가운데 필요한 것에만 따옴표를 붙입니다. 이 동작을 `quoteProps = "consistent"`로
바꾸지 마세요. 메서드 이름에도 따옴표가 붙어 `object-shorthand`가 보고하고, 그 자동
수정은 `super`를 쓰는 메서드를 깨뜨립니다.

ESLint 설정을 쓰던 프로젝트는 첫 포맷에서 많은 줄이 바뀝니다.

```diff
 import { join } from 'node:path'
+
 import { load } from './load'

-export function read(name: string, options: { strict: boolean, trim: boolean }) {
+export function read(name: string, options: { strict: boolean; trim: boolean }) {
   const path = join('data', name)
   if (options.strict) {
     return load(path)
-  }
-  else {
-    return load(path, 'Can\'t read')
+  } else {
+    return load(path, "Can't read")
   }
 }
```

연산자 설정(`experimentalOperatorPosition`)은 Prettier에서 실험적 옵션입니다.
드물게 교차 타입의 구성 요소 사이에 주석이 있는 코드는 `bun fmt`를 한 번 더 실행해야
`bun fmt --check`를 통과하며, 주석 위치에 따라서는 끝내 통과하지 못합니다. Prettier의
기본값을 쓰려면 `"end"`로 바꾸세요.

import 정렬은 같은 모듈에서 가져오는 import 두 개를 하나로 합칠 수 있습니다. 그래서 그중 하나에
붙인 `// @ts-expect-error`가 효과를 잃을 수 있습니다. 모듈이 내보내지 않는 이름이
있다면 import를 하나로 쓰고, 주석을 그 이름 바로 위에 두세요. 그러면 주석이 그 이름을 따라다닙니다. 타입은 별도의
`import type`으로 가져오세요. `bun lint --fix`가 인라인 `type` 이름을 주석 없이
그쪽으로 옮기기 때문입니다.

```ts
import type {
  // @ts-expect-error the types do not declare it
  MissingType,
} from './module'
import {
  // @ts-expect-error the types do not declare it
  missing,
  present,
} from './module'
```

타입이 없는 모듈처럼 모듈 전체에 대한 오류는 TypeScript가 모듈 이름이 있는 줄에
보고합니다. 이때는 import 하나를 한 줄로 쓰고 주석을 그 위에 두세요. 그 줄이
120자를 넘으면 `bun fmt`가 줄을 나누지 않도록 주석 위에 `// prettier-ignore`도 넣으세요.

### `lint-fmt.toml`에서 뺀 규칙

`lint.toml`을 쓰면 `bun lint --fix`와 `bun fmt`가 서로의 결과를 계속 되돌릴 수
있습니다. `lint-fmt.toml`은 `lint.toml`에서 다음 규칙을 뺀 파일입니다. 규칙별 이유는
`src/formatter-rules.ts`에 있습니다.

- `react/jsx-one-expression-per-line`, `unicorn/number-literal-case`: 포매터와
  충돌합니다. 포매터는 텍스트와 요소를 한 줄에 채우고 `0xabcdef`를 소문자로 씁니다.
- `react/jsx-closing-bracket-location`, `closing-tag-location`, `curly-newline`,
  `curly-spacing`, `equals-spacing`, `first-prop-new-line`, `indent-props`,
  `max-props-per-line`, `tag-spacing`: 포매터가 정하는 레이아웃만 검사합니다.

`curly`는 켜져 있습니다. 이 규칙이 추가한 중괄호는 `bun fmt`가 다시 배치하므로
`bun lint --no-script --fix`를 먼저, `bun fmt --no-script`를 나중에 실행하세요. 그 뒤에도 `bun lint`가 자동으로
고칠 수 있는 오류를 보고하면 둘을 한 번 더 실행하세요.

한 가지 경우는 다시 실행해도 없어지지 않습니다. `;(async () => { ... })()`처럼
`bun fmt`가 import 다음의 첫 문장 앞에 `;`를 붙이는 경우입니다. 배열, 정규식 리터럴,
템플릿 리터럴로 시작해도 마찬가지입니다.
`bun lint --fix`는 `import/newline-after-import` 때문에 `;`를 별도의 줄로 옮기고,
`bun fmt`는 다시 붙이며, 둘을 몇 번 실행해도 `bun lint`는 계속 보고합니다. 대신
`void (async () => { ... })()`로 쓰거나 이름 있는 함수를 호출하세요.

### Prettier 설정이 이미 있는 경우

`[fmt]`에 있는 옵션은 Prettier 설정보다 우선합니다. 하지만 `fmt.toml`에 없는 옵션은
`bun fmt`가 Prettier 설정에서 읽습니다. 또 Prettier 설정이 있으면 Bun은 TOML 파일을 포맷하지 않고, 디렉터리를 포맷할 때는 오류 없이 건너뜁니다.
TOML 파일을 직접 지정하면 "No parser could be inferred" 오류와 종료 코드 2로 실패합니다.
`fmt.toml`을 쓰기 시작하면 Prettier 설정 파일이나 `package.json`의 `prettier` 키를 지우세요.

### ESLint를 이미 쓰는 경우

ESLint를 대체하려면 `eslint.config.*`를 지우고 위와 같이 두 파일을 모두 씁니다.

ESLint를 유지하고 포맷만 `bun fmt`로 하려면 `fmt.toml`만 복사하고, 결과를 되돌리는
ESLint 규칙을 끕니다. `stylistic: false`는 `curly`도 끄므로 다시 켜야 합니다.

```js
export default pleaseai({
  stylistic: false,
  rules: {
    'curly': ['error', 'all'],
    'perfectionist/sort-imports': 'off',
    'perfectionist/sort-named-imports': 'off',
    'unicorn/number-literal-case': 'off',
    'yaml/block-mapping': 'off',
    'yaml/block-sequence': 'off',
  },
})
```

## Vue, Svelte, Astro 파일

`bun lint`는 기본적으로 이 파일을 건너뜁니다. `lint-fmt.toml`과 `lint-plugins.toml`에는
세 가지 파일 유형마다 override가 하나씩 있고, 다음 명령이 그 설정으로 `<script>` 블록과
Astro 프런트매터를 검사합니다.

```bash
bun lint --no-script --flavor=oxlint --allow=correctness --import-plugin --node-plugin --no-error-on-unmatched-pattern "**/*.{vue,svelte,astro}"
```

프로젝트에 이런 파일이 있으면 `please-style init --fast`는 `lint`와 `lint:fix`
스크립트에서 JavaScript와 TypeScript 파일을 검사하는 `bun lint` 뒤에 이 명령을
추가합니다. 명령은 `&&`로 이어지므로, JavaScript나 TypeScript 파일에 문제가 있으면
컴포넌트 파일을 검사하기 전에 멈춥니다.

- **검사하는 것:** `@pleaseai/eslint-config`가 파일 유형별 스크립트에 켜는 규칙 가운데
  해당 설정 파일에 있는 규칙입니다.
- **검사하지 않는 것:** 템플릿, 마크업, 스타일, `vue`·`svelte`·`astro` ESLint 플러그인의
  규칙, 쓰지 않는 변수와 import, `var` 선언(`no-var`의 자동 수정이 템플릿에서 대입하는
  변수를 `const`로 바꿀 수 있습니다), `type`이 표현식인 스크립트입니다. Vue와 Svelte
  파일에서는 `no-array-constructor`, `no-new-wrappers`,
  `prefer-exponentiation-operator`, `prefer-object-has-own`도, Vue 파일에서는 `no-wrapper-object-types`도
  검사하지 않습니다. 파일의 다른 스크립트가 `Math` 같은 이름을 직접 import해도 이
  규칙의 자동 수정은 전역인 줄 알고 코드를 바꾸기 때문입니다. `no-extra-boolean-cast`는
  세 유형 모두에서 끕니다. 자동 수정이 파일에서 직접 import한 `Boolean`의 호출까지 없애기
  때문입니다. `use-isnan`과 `valid-typeof`는 세 유형 모두에서, `no-unsafe-negation`은
  Svelte와 Astro 파일에서, `no-new-wrappers`는 Astro 파일에서도 끕니다. 이 명령에서는
  자동 수정이 `value === NaN`을 `isNaN(value)`로 바꾸는 것처럼 코드의 동작을 바꾸기
  때문입니다. Vue 파일에서는 `no-import-type-side-effects`도 끕니다. 자동 수정이
  `import {} from './register'`를 타입 import로 바꿔 모듈이 더는 실행되지 않기
  때문입니다. `strict.toml`은 이 파일에 적용되지 않습니다.
- **알려진 차이:** `src/component-rules.ts`에 뺀 규칙, 아무것도 보고하지 않는 규칙,
  ESLint와 다르게 동작하는 규칙이 이유와 함께 있습니다.
  `test/component-parity.test.ts`가 모든 규칙을 ESLint와 비교합니다. Vue와 Svelte
  파일의 차이는 원인이 같은 것이 많습니다. `bun lint`는 스크립트를 각각 따로 검사하지만
  ESLint는 두 스크립트를 하나의 모듈로 읽습니다. 그래서 두 스크립트를 함께 봐야 하는
  규칙은 문제를 놓치거나 더 보고할 수 있고, `eslint-disable` 주석은 자신이 있는
  스크립트에만 적용됩니다.
- **Astro의 클라이언트 스크립트:** ESLint는 Astro 파일의 클라이언트 `<script>`를 각각
  TypeScript 파일로 검사합니다. `bun lint`는 경로로 규칙을 고르므로 이 스크립트에도
  프런트매터의 규칙을 적용합니다. 그래서 대부분의 TypeScript 규칙과 `no-var`,
  `prefer-const`, `n/no-top-level-await`가 여기서는 실행되지 않습니다. 전체 목록은
  `src/component-rules.ts`의 `ASTRO_CLIENT_SCRIPT_DIFFERENCES`에 있습니다.
- **옵션:** Bun 문서에는 이 용도로 나와 있지 않습니다. 그래서 새 Bun 버전이 이 방법으로
  파일을 검사하지 않으면 테스트가 실패합니다. `--flavor=oxlint`는 `bun lint`가 이 파일을
  읽게 하고, `--allow=correctness`는 ESLint 설정에 없는 기본 규칙을 끕니다. 두 플러그인
  옵션은 `import/*`와 `n/*` 규칙을 추가합니다.

두 번째 명령은 파일의 모든 `<script>`를 코드로 파싱합니다. `<svelte:head>`의 JSON-LD
스크립트도 마찬가지이고, 템플릿 속성이나 보간식의 문자열 안에 있는 `<script>`도
마찬가지이며 `lint:fix`가 이 내용을 고쳐 쓸 수 있습니다. JSON-LD 스크립트가 있는 올바른
Svelte 파일은 파싱 오류가 나고 명령이 실패합니다. Bun에는 이를 바꾸는 옵션이 없고,
disable 주석과 빈 override도 소용이 없습니다. 대신 `{@html}`로 태그를 쓰세요.
`<\/script>`의 백슬래시는 꼭 필요합니다.

```svelte
<svelte:head>
  {@html `<script type="application/ld+json">{"@context": "x"}<\/script>`}
</svelte:head>
```

Vue 파일의 커스텀 블록 안에 있는 `<script>`도 같은 방식으로 실패합니다. JSON-LD 스크립트가
있는 Astro 파일은 통과합니다.

이 파일에서만 규칙을 바꾸려면 관리 블록이나 직접 복사한 테이블 뒤에 override를
추가하세요.

```toml
[[lint.overrides]]
files = [ "**/*.{vue,svelte,astro}" ]

[lint.overrides.rules]
curly = "off"
```

## JSON과 Markdown 파일

`data.config.mjs`는 JSON 파일의 중복 키를 찾고, `@pleaseai/eslint-config`가 Markdown에
켜는 규칙 15개로 Markdown 파일을 검사합니다. Bun에 내장된 규칙이라 `@eslint/json`과
`@eslint/markdown`은 설치하지 않아도 됩니다. `please-style init --fast`가 이 명령을
`lint` 스크립트에 추가합니다. 직접 실행하려면 다음과 같이 하세요.

```bash
bun -c=node_modules/@pleaseai/bun-lint-config/data.toml lint --no-script --flavor eslint --config node_modules/@pleaseai/bun-lint-config/data.config.mjs --no-error-on-unmatched-pattern "**/*.{json,jsonc,json5,md}"
```

`data.toml`은 빈 `bunfig.toml`입니다. Bun 1.5.0에서는 프로젝트의 `[lint]` 설정과
`--config`를 함께 쓸 수 없기 때문에 필요합니다. 규칙을 끄려면
`--rule "markdown/no-multiple-h1: off"`를 추가하세요. 한 곳에서만 끄는 주석은
[가이드](https://code-style.pages.dev/ko/fast-lint-mode#json-markdown-yaml-파일)에 있습니다.

패키지 없이 이 규칙이 실행된다는 것은 Bun 문서에 없습니다. 이 패키지의 테스트가 명령을
직접 실행하며, Bun에서 동작이 바뀌면 실패합니다.
[`src/data-rules.ts`](./src/data-rules.ts)에는 JSON, YAML, TOML, Markdown 파일의 ESLint
규칙 91개를 각각 무엇이 대신하는지, 대신하는 것이 없으면 그 이유가 있습니다. YAML
규칙은 [`@pleaseai/ast-grep-config`](../ast-grep-config/README.ko.md#yaml-규칙)에 있습니다.

## 플러그인 규칙

`lint-plugins.toml`은 `lint-fmt.toml`에 Bun이 내장하지 않은 규칙 122개를 더한
파일입니다. `bun lint`는 이 규칙들을 실행하려고 원래의 ESLint 플러그인을 불러옵니다.
ESLint 설정 파일은 필요 없습니다. 대신 린트가 느려지며, 측정한 시간은
[빠른 린트 모드 가이드](https://code-style.pages.dev/ko/fast-lint-mode#속도)에 있습니다.

```bash
bunx @pleaseai/code-style init --fast --plugins
```

`init`은 `lint-fmt.toml` 대신 이 파일을 `bunfig.toml`에 쓰고, 플러그인에 필요한
패키지를 설치합니다. 패키지와 버전 범위는 이 패키지의 `package.json`에 있는
`pluginPackages`에 나와 있습니다. 다른 버전을 쓰는 프로젝트에도 이 패키지를 설치할 수
있도록 `peerDependencies`에는 넣지 않았습니다. 파일을 직접 복사한다면 패키지도 직접
설치하세요.

### 규칙을 끄는 주석과 override의 이름

Bun은 `jsdoc`과 `n`이라는 이름을 이미 쓰고 있고, `eslint-comments`는 패키지 이름으로
부릅니다. ESLint에서 쓰던 이름을 주석에 적으면 `bun lint`가 무시합니다.

| ESLint 설정                  | `bun lint`                            |
| ---------------------------- | ------------------------------------- |
| `jsdoc/*`                    | `jsdoc-js/*`                          |
| `node/no-deprecated-api`     | `n-js/no-deprecated-api`              |
| `node/prefer-global/buffer`  | `n-js/prefer-global/buffer`           |
| `node/prefer-global/process` | `n-js/prefer-global/process`          |
| `eslint-comments/*`          | `@eslint-community/eslint-comments/*` |

그 밖의 `node/*` 규칙(예: `node/no-path-concat`)은 `bun lint`에 내장되어 있어
이름이 같습니다.

### 뺀 규칙

규칙 7개를 뺐으며, 규칙별 이유는 `src/plugin-rules.ts`에 있습니다.

- `sonarjs/no-commented-code`는 `bun lint`에서 아무것도 보고하지 않습니다. 실제로 잃는
  검사는 이것뿐입니다.
- `sonarjs/no-identical-conditions`가 찾는 문제는 내장 규칙이 이미 보고합니다.
- `antfu/consistent-chaining`, `antfu/consistent-list-newline`,
  `perfectionist/sort-imports`, `perfectionist/sort-named-imports`는 `bun fmt`와
  충돌합니다.
- `node/process-exit-as-throw`는 스스로 보고하는 것이 없습니다.

테스트에서 모든 규칙을 `bun lint`와 ESLint로 각각 실행해 보고 내용과 자동 수정 결과를
비교합니다. 다른 규칙은 하나입니다. 일부 TypeScript 파일에서 `bun lint`는 첫 문장 위에
있는 `command/command` 주석을 실행하지 않습니다.

몇몇 플러그인 규칙은 내장 규칙과 일부 겹쳐서 같은 문제가 두 번 나올 수 있습니다.
`src/plugin-rules.ts`의 `PARTLY_DUPLICATE_PLUGIN_RULES`에 그 목록과 플러그인 규칙만
찾는 문제가 나와 있습니다. `sonarjs/no-dead-store`를 실행하는 파일에서는 Bun이 기본으로
켜는 내장 규칙 `no-useless-assignment`를 끕니다.

### 끄기

옵션 없이 `init`을 실행해 빠른 린트 모드를 고르고, 플러그인 규칙을 켤지 묻는 질문에
아니요로 답하세요. `lint-plugins.toml`을 직접 복사했다면 그 자리에 `lint-fmt.toml`을
다시 넣으세요. 어느 경우든 플러그인 규칙을 직접 지정한 항목은 삭제하세요. `bun lint`가
이 항목에서 멈춥니다.

## strict 규칙

`strict.toml`에는 ESLint 설정의 `strict` 옵션에 있는 규칙 5개가 들어 있습니다. `null`
예외가 없는 `eqeqeq`, `import/no-self-import`, `no-promise-executor-return`,
`unicorn/prefer-set-has`, `@typescript-eslint/no-confusing-non-null-assertion`이며
모두 Bun에 내장되어 있습니다.

파일을 `bunfig.toml`의 맨 끝, 관리 블록이나 직접 복사한 테이블 뒤에 덧붙이세요.
`init`은 이 부분을 그대로 둡니다.

```bash
cat node_modules/@pleaseai/bun-lint-config/strict.toml >> bunfig.toml
```

`init`은 복사한 테이블을 건드리지 않습니다. 패키지를 업그레이드한 뒤에는 `bunfig.toml`에서
이 테이블을 새 파일의 내용으로 바꾸세요. 이전 내용을 두고 덧붙이면 새 파일에서 빠진 규칙이
계속 켜져 있습니다. 뒤에 있는 테이블이 앞의 테이블보다 우선하므로 위치는 그대로 두세요.
규칙을 끄려면 테이블을 삭제하세요.

## 다시 생성하기

린트 설정 파일 네 개는 `@pleaseai/eslint-config`와, Bun이 네이티브로 실행하는 규칙을 커밋해
둔 스냅숏인 `builtin-rules.json` 두 가지에서 생성합니다. 생성한 파일이 둘 중 하나와
맞지 않으면 테스트가 실패합니다.

```bash
# PATH의 Bun으로 스냅숏을 갱신합니다. 다른 Bun 빌드(1.5.0 이상)를 쓰려면
# BUN_LINT_BIN을 지정합니다.
bun run update-rules
# 린트 설정 파일 네 개를 다시 생성합니다.
bun run generate
```

ESLint 설정이 Bun.Glob으로 표현할 수 없는 glob(`?(…)` 외의 extglob)이나 TOML로
표현할 수 없는 규칙 옵션(`null`, 함수, 정규식)을 쓰면 생성기가 실패합니다.

## 라이선스

MIT
