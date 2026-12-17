import { describe, expect, it } from 'vitest'
import { cutePseudonym } from './pseudonym'

describe('cutePseudonym', () => {
  it('returns a stable adjective + noun alias', () => {
    expect(cutePseudonym('participant-123')).toMatch(/^[A-Z][a-z]+ [A-Z][a-z]+$/)
    expect(cutePseudonym('participant-123')).toBe(cutePseudonym('participant-123'))
    expect(cutePseudonym('participant-123')).not.toBe(cutePseudonym('participant-999'))
    expect(cutePseudonym('participant-123')).toBe('Quick Fern')
    expect(cutePseudonym('abc123')).toBe('Clever Ibex')
  })

  it('never looks like Guest + hex codes', () => {
    expect(cutePseudonym('abc123')).not.toMatch(/^Guest /)
  })
})
