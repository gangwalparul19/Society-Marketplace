import { act, renderHook } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { useNow } from './clock'

afterEach(() => vi.useRealTimers())

describe('useNow', () => {
  it('moves the moment a cut-off passes, not only once a minute', () => {
    vi.useFakeTimers({ now: new Date('2027-01-04T10:00:05Z') })
    const closesAt = '2027-01-04T10:00:20Z'
    const { result } = renderHook(() => useNow([{ closesAt }]))
    const first = result.current

    act(() => vi.advanceTimersByTime(10_000))
    expect(result.current).toBe(first)

    act(() => vi.advanceTimersByTime(6_000))
    expect(result.current.getTime()).toBeGreaterThanOrEqual(Date.parse(closesAt))
  })
})
