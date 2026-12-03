import { describe, expect, it } from 'vitest'

import { toInternalPath } from './internal-path'

describe('toInternalPath', () => {
  it.each([
    [undefined],
    [42],
    [['/account']],
    ['account'],
    ['https://outside.example.test'],
    ['//outside.example.test'],
    ['/\\outside.example.test'],
    ['/.//outside.example.test'],
    ['/nested/..//outside.example.test'],
    ['/%2Foutside.example.test'],
    ['/%5Coutside.example.test'],
    ['/reports%00'],
    ['/reports%0D%0A'],
    ['/re\tports'],
    ['/%zz'],
  ])('falls back for an unsafe destination %j', (path) => {
    expect(toInternalPath(path)).toBe('/account')
  })

  it.each([
    '/api',
    '/api/session',
    '/auth',
    '/auth/sign-in?redirect=/reports',
    '/AUTH/sign-up',
    '/%61pi/session',
    '/%61uth%2Fsign-in',
    '/reports/../api/session',
    '/reports/%2e%2e/auth/sign-up',
  ])('falls back for a blocked API or auth destination %s', (path) => {
    expect(toInternalPath(path)).toBe('/account')
  })

  it.each([
    ['/', '/'],
    ['/reports?tab=details#notes', '/reports?tab=details#notes'],
    ['/reports/./2026/../summary?tab=1#x', '/reports/summary?tab=1#x'],
    ['/résumé?q=x%2By#intro', '/r%C3%A9sum%C3%A9?q=x%2By#intro'],
    ['/apiary?link=%2Fapi%2Fme', '/apiary?link=%2Fapi%2Fme'],
    ['/author', '/author'],
  ])('retains the safe normalized destination %s', (path, expected) => {
    expect(toInternalPath(path)).toBe(expected)
  })
})
