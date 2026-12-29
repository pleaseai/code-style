# `yaml-no-duplicate-key`

|             |                                                              |
| ----------- | ------------------------------------------------------------ |
| Rule file   | [`yaml-no-duplicate-key`](./yaml-no-duplicate-key.yml)       |
| Languages   | YAML (`.yml`, `.yaml`)                                       |
| Severity    | `error`                                                      |
| ESLint rule | None. ESLint reports it as a syntax error of the YAML parser |

## Why

YAML does not allow the same key twice in one mapping. Some readers fail, and
others silently keep one of the values, so a setting seems to have no effect.

## Wrong

```txt
retries: 1
timeout: 30
retries: 3
```

## Right

```yaml
retries: 3
timeout: 30
```

## How to fix

Keep the key that has the value you want, and remove the other one.

## Known gaps

The rule compares keys as they are written. The samples below are examples of what
is missed. ESLint reports each of them, and a test checks them.

A key with quotes and the same key without them, or with other quotes:

```txt
a: 1
"a": 2
```

A key with a tag or an anchor and the same key without it:

```txt
a: 1
&anchor a: 2
```

A key without a value in braces:

```txt
{ a, a }
```

Two equal keys that are or contain a block scalar, which the rule does not compare:

```txt
? |-
  a
: 1
? |-
  a
: 2
```

The rule also reports a list or a mapping that is a key twice, as in
`{ [a]: 1, [a]: 2 }`. YAML does not allow that either, but ESLint accepts it.

An alias counts as the same key each time, as in `*a : 1` and `*a : 2`. That is
wrong when the anchor `&a` is defined again between the two.

The time grows with the square of the number of keys directly in one mapping: a
mapping with 1,000 keys takes about one second, and one with 2,000 keys about four.
Skip such a file with `--globs '!locales/**'`, or turn the rule off with
`--off=yaml-no-duplicate-key`.
