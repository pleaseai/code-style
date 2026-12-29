import { expect, test } from 'bun:test'

import { ignorePatternsOf } from '../src/bunfig'

test('ignorePatternsOf reads the list with any spacing around the equals sign', () => {
  expect(ignorePatternsOf('ignorePatterns = ["a", "b"]\n')).toEqual(['a', 'b'])
  expect(ignorePatternsOf('ignorePatterns=["a", "b"]\n')).toEqual(['a', 'b'])
  expect(ignorePatternsOf('ignorePatterns  =  [\n  "a",\n  "b",\n]\n')).toEqual(['a', 'b'])
})
