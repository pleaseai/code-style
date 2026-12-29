# `yaml-no-empty-sequence-entry`

|             |                                                                      |
| ----------- | -------------------------------------------------------------------- |
| Rule file   | [`yaml-no-empty-sequence-entry`](./yaml-no-empty-sequence-entry.yml) |
| Languages   | YAML (`.yml`, `.yaml`)                                               |
| Severity    | `error`                                                              |
| ESLint rule | `yaml/no-empty-sequence-entry`                                       |

## Why

An entry without a value is `null`. Readers that expect a list of strings fail on it
or skip it.

## Wrong

```txt
branches:
  -
  - main
```

## Right

```yaml
branches:
  - main
```

## How to fix

Add the missing value, or remove the entry. Write `- null` for an intended null.

## Known gaps

The sample below is missed. ESLint reports it, and a test checks it.

An empty entry with an anchor or a tag:

```txt
- &anchor
- main
```
