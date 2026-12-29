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

The sample below is missed. ESLint reports it, and a test checks it.

An empty key with an anchor or a tag:

```txt
&anchor : 1
```
