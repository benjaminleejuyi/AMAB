import { describe, expect, it } from 'vitest'
import { formatRelativeTime } from './time'

describe('formatRelativeTime', () => {
  const now = Date.parse('2026-12-17T12:00:00Z')

  it('uses relative minutes and hours instead of a fixed label', () => {
    expect(formatRelativeTime(now - 30_000, now)).toBe('just now')
    expect(formatRelativeTime(now - 5 * 60_000, now)).toBe('5 min ago')
    expect(formatRelativeTime(now - 60 * 60_000, now)).toBe('1 hour ago')
    expect(formatRelativeTime(now - 3 * 60 * 60_000, now)).toBe('3 hours ago')
  })

  it('falls back safely for missing timestamps', () => {
    expect(formatRelativeTime(0, now)).toBe('just now')
    expect(formatRelativeTime(Number.NaN, now)).toBe('just now')
  })
})
