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

The rule reads two or more `as` or `<T>` assertions in a row, also with
parentheses between them. A chain of only `const` assertions is accepted, as in
ESLint. It reports a chain when:

- the operand is a name, a literal, an object, an array, a function or class
  expression, a unary or parenthesized expression, or an access, call, `!`, or
  `new` on one of these, and
- the chain is a whole value: an initializer or default, an assignment, a
  `return`, `throw`, or `yield` value, a statement, an export, an argument, an
  element, property value, or spread, a template or JSX substitution, an arrow
  body, a ternary part, inside parentheses or brackets, a `for` head, a `case`
  label, an enum member, or the right side of `??`, `||`, `&&`, or an equality
  comparison (`===`, `!==`, `==`, `!=`).
  A `satisfies` may follow it, and `await` may stand before its operand.

Everything else is missed on purpose.

The samples below are examples of what is missed. ESLint reports each of them, and
a test checks them.

ast-grep's parser binds `as` tighter than `await` and `**`. A chain that starts
further left than the `await`, or that is the right side of `**`, is not reported.

```txt
a ** x as A as B;
!await x as A as B;
typeof await x as A as B;
b + await x as A as B;
```

The parser groups operators around assertions differently from TypeScript, so a
chain is reported only when its operand is a name, a literal, a parenthesized
expression, or an access or call on one of these, and the chain stands alone,
for example as a value, an argument, or a returned value. After `??`, `||`,
`&&`, or an equality comparison, the part right of the operator has to be such an
operand.

```txt
a + x as A as B;
a ?? <A>x as B;
a ?? await x as A as B;
a ?? b + c as A as B;
a ?? b === x as A as B;
a || b && x as A as B;
n > min as unknown as number
n <= min as A as B;
await await x as A as B;
x = a ?? <A><B>y;
typeof 1 | <A>1 as B as C;
await a as A as B as () => A!;
new new Foo() as B as A;
function g() { return new new Foo() as B as { a: 1 } as const && 's'!.y; }
<const>x as A! as object;
x as object as object! | 's' as A as B;
{ a: 1 }`t` as unknown as A;
<const>((x as A) as B) < y;
```

A chain that starts with `<T>` and reads an operand with `!` is not reported,
because the parser puts the `!` around the assertions.

```txt
f(<B><unknown>a!);
f(<unknown>a! as B);
```

A comment between `new` and its class, with a line break, hides chains in that
class or in the arguments of the call.

A `!` or `satisfies` right of `??`, `||`, or `&&` hides the chain.

```txt
const v = cached ?? map.get(key)! as unknown as User;
const v = cached ?? map.get(key)!.x as unknown as User;
left && value! as A as B;
left && value satisfies Input as A as B;
a ?? x satisfies A as B as C;
```

A chain followed by `satisfies` and another assertion, or with a type name that has
three or more parts and type arguments, is not reported.

```txt
x as A as B satisfies C as D;
const a = y as A as NS.C.D<T>;
```
