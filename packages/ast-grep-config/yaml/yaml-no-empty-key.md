# `yaml-no-empty-key`

|             |                                                |
| ----------- | ---------------------------------------------- |
| Rule file   | [`yaml-no-empty-key`](./yaml-no-empty-key.yml) |
| Languages   | YAML (`.yml`, `.yaml`)                         |
| Severity    | `error`                                        |
| ESLint rule | `yaml/no-empty-key`                            |

## Why

A pair without a key gets the key `null`. It is almost always a typing mistake, and
most readers do not show it.

## Wrong

```txt
: value
```

## Right

```yaml
name: value
```

## How to fix

Add the missing key, or remove the pair.

## Known gaps

The samples below are missed. ESLint reports them, and a test checks them.

An empty key with an anchor or a tag:

```txt
&anchor : 1
```

An empty `?` key after another entry in braces or brackets, which tree-sitter cannot parse:

```txt
{ a: 1, ? : 2 }
```
