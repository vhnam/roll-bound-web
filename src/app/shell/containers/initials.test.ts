import { expect, it } from 'vitest'

import { initialsOf } from './initials'

it.each([
  ['Ada King Lovelace', 'ada@example.test', 'AL'],
  ['Cher', 'cher@example.test', 'C'],
  ['', 'name@example.test', 'N'],
  ['  \t ', 'blank@example.test', 'B'],
  ['𐐨 Example', 'person@example.test', '𐐀E'],
  ['', '', ''],
])('derives initials for name %j and email %j', (name, email, expected) => {
  expect(initialsOf(name, email)).toBe(expected)
})
