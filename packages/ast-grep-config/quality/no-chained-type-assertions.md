# `no-chained-type-assertions`

|             |                                                                                                                                                                                                 |
| ----------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Rule files  | [`ts-quality-no-chained-type-assertions`](./typescript/ts-quality-no-chained-type-assertions.yml), [`tsx-quality-no-chained-type-assertions`](./tsx/tsx-quality-no-chained-type-assertions.yml) |
| Languages   | TypeScript (`.ts`, `.mts`, `.cts`), TSX (`.tsx`)                                                                                                                                                |
| Severity    | `warning`                                                                                                                                                                                       |
| ESLint rule | `quality/no-chained-type-assertions` in [`@pleaseai/eslint-config`](../../eslint-config/README.md)                                                                                              |
| Decision    | Ship with gaps                                                                                                                                                                                  |

## Why

`input as unknown as User` tells the compiler to forget what it knows and accept
a type nothing has checked. If the source type changes later, the chain still
compiles and the error appears at run time, far from the assertion.

## Wrong

```ts
const user = input as unknown as User
```

## Right

```ts
const user = parseUser(input)
```

## How to fix

1. Remove the intermediate assertion. If the code compiles, you are done.
2. If it does not, the types really differ. Fix the type where the value is
   created, or make the function that returns it generic.
3. For data from outside the program, check it with a schema or a type guard and
   use the checked type.

## Known gaps

ESLint reports the code below and this rule does not. Every case is checked by a
test.

ast-grep's parser binds `as` tighter than `await` and `**`. A chain that starts
further left than the `await`, or that is the right side of `**`, is not reported.

```txt
a ** x as A as B;
!await x as A as B;
typeof await x as A as B;
b + await x as A as B;
```
