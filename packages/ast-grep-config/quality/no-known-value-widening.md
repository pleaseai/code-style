# `no-known-value-widening`

|             |                                                                                                                                                                                     |
| ----------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Rule files  | [`ts-quality-no-known-value-widening`](./typescript/ts-quality-no-known-value-widening.yml), [`tsx-quality-no-known-value-widening`](./tsx/tsx-quality-no-known-value-widening.yml) |
| Languages   | TypeScript (`.ts`, `.mts`, `.cts`), TSX (`.tsx`)                                                                                                                                    |
| Severity    | `warning`                                                                                                                                                                           |
| ESLint rule | `quality/no-known-value-widening` in [`@pleaseai/eslint-config`](../../eslint-config/README.md)                                                                                     |
| Decision    | Ship with gaps                                                                                                                                                                      |

## Why

Annotating a value you just wrote as `unknown`, `object`, or an open dictionary
discards the exact type the compiler already had. Later code then needs checks or
assertions to get it back, and misspelled keys are accepted.

## Wrong

```ts
const routes: Record<string, string> = { home: '/', login: '/login' }
```

## Right

```ts
const routes = { home: '/', login: '/login' } satisfies Record<string, string>
```

## How to fix

1. Remove the annotation and let TypeScript infer the type.
2. To check the value against a broader type, use `satisfies`.
3. If the value should have a contract, annotate it with a named type.
4. An empty `{}` that starts a dictionary is not reported.

## Known gaps

The rule reads a value written in place (a literal, object, array, function,
class, `new`, or unary expression) that gets a broad type from a variable or class
field annotation, a return type, or an assertion that is a whole value (see
`no-chained-type-assertions`). The broad types are `unknown`, `object`, an object
type literal with members, a type literal with an index signature, and `Record`
with a `string`, `number`, `symbol`, or `PropertyKey` key, also in parentheses or
in `Readonly`, `Partial`, `Required`, or `NonNullable`. Unions and intersections
are not read as the broad type. Everything else is missed on purpose.

The samples below are examples of what is missed. ESLint reports each of them, and
a test checks them.

A value that arrives through another variable is not followed.

```txt
type Command = () => void; const startCommand = () => {}; const source = { start: startCommand }; const commands: Record<string, Command> = source;
type Command = () => void; const startCommand = () => {}; type Open = Record<string, Command>; const source = { start: startCommand }; const commands: Open = source;
type Command = () => void; const startCommand = () => {}; type Open = { [key: string]: Command }; const source = { start: startCommand }; const commands: Open = source;
type Command = () => void; const startCommand = () => {}; type Open = { [key in string]: Command }; const source = { start: startCommand }; const commands: Open = source;
type Command = () => void; const startCommand = () => {}; type Open = Readonly<Record<string, Command>>; const source = { start: startCommand }; const commands: Open = source;
```

A source variable with its own type annotation is not followed.

```txt
const s: Foo = { a: 1 }; const v: unknown = s; f(v as X);
```

Values assigned after the declaration are not checked.

```txt
let value: unknown; value = {};
type Command = () => void; const startCommand = () => {}; let commands: Record<string, Command>; commands = { start: startCommand };
```

Named type aliases are not followed, neither as the type nor as the key.

```txt
type Command = () => void; const startCommand = () => {}; function outer() { type Open = Record<string, Command>; const commands: Open = { start: startCommand }; }
type Command = () => void; const startCommand = () => {}; type Index<T> = Record<string, T>; const commands: Index<Command> = { start: startCommand };
type Command = () => void; const startCommand = () => {}; type Identity<T> = T; const commands: Identity<Record<string, Command>> = { start: startCommand };
type Command = () => void; const startCommand = () => {}; type Index<T> = Record<string, T>; type CommandsByName = Index<Command>; const commands: CommandsByName = { start: startCommand };
type Command = () => void; const startCommand = () => {}; type Index<T = Command> = Record<string, T>; const commands: Index = { start: startCommand };
type Command = () => void; const startCommand = () => {}; type Key = string; const commands: Record<Key, Command> = { start: startCommand };
```

Calls to a type guard with an argument whose type is already known are not
checked.

```txt
function isString(value: unknown): value is string { return true; } isString('known');
function isString(value: unknown): value is string { return true; } const known = 'known'; isString(known);
function isString(value: string | unknown): value is string { return true; } isString('known');
function isString(value: unknown): value is string { return true; } function check(known: string): boolean { return isString(known); }
const isString = (value: unknown): value is string => true; const known: string = getValue(); isString(known);
type User = { readonly id: string }; function isUser(value: unknown): value is User { return true; } function parse(): User { return { id: 'known' }; } const user = parse(); isUser(user);
```

The parser groups operators around assertions differently from TypeScript, so an
assertion is read only where it stands alone, for example as a value, an
argument, or a returned value. These are missed too.

```txt
/r/ as { a: 1 }! as unknown;
const out = ok && 1! as unknown;
async function f() { const v = await (1 as unknown) as T; }
const x = a ?? 1 as T as unknown;
const x = 1 as unknown satisfies B as C;
```

A declaration named `Record`, `PropertyKey`, `Readonly`, `Partial`, `Required`,
or `NonNullable` anywhere in the file, even in an unrelated function, turns off
the check that uses that built-in name for the whole file.

```txt
function local() { type Record<K, V> = { key: K; value: V } } const value: Record<string, number> = { a: 1 };
function local() { type PropertyKey = string } const value: Record<PropertyKey, number> = { a: 1 };
function local() { type Readonly<T> = T } const value: Readonly<Record<string, number>> = { a: 1 };
```

An `accessor` field is not checked.

```txt
class A { static accessor a: object = {} }
```
