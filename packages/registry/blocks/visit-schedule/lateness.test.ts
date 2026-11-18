import { describe, expect, it } from 'vitest'
import { lateness } from './lateness'

const T = '2026-11-18'
const g = (due: string, after: number, today = T) =>
    lateness(due, after, today, 'gregorian')

describe('lateness', () => {
    it('upcoming', () => {
        expect(g('2026-12-09', 14)).toEqual({ state: 'upcoming' })
    })

    it('today, from a day or a stored timestamp', () => {
        expect(g('2026-11-18', 14)).toEqual({ state: 'today' })
        expect(g('2026-11-18T00:00:00.000', 14)).toEqual({ state: 'today' })
    })

    it('late within lateAfterDays', () => {
        expect(g('2026-11-12', 14)).toEqual({
            state: 'late',
            late: { count: 6, unit: 'day' },
        })
    })

    it('the lateAfterDays edge', () => {
        expect(g('2026-11-04', 14)).toEqual({
            state: 'late',
            late: { count: 2, unit: 'week' },
        })
        expect(g('2026-11-03', 14)).toEqual({
            state: 'missed',
            late: { count: 2, unit: 'week' },
        })
        expect(g('2026-11-17', 0)).toEqual({
            state: 'missed',
            late: { count: 1, unit: 'day' },
        })
    })

    it('units step up', () => {
        expect(g('2026-11-05', 0).late).toEqual({ count: 13, unit: 'day' })
        expect(g('2026-09-19', 0).late).toEqual({ count: 8, unit: 'week' })
        expect(g('2026-09-18', 0).late).toEqual({ count: 2, unit: 'month' })
        expect(g('2026-06-12', 14)).toEqual({
            state: 'missed',
            late: { count: 5, unit: 'month' },
        })
        expect(g('2024-11-19', 0).late).toEqual({ count: 23, unit: 'month' })
        expect(g('2024-11-18', 0).late).toEqual({ count: 2, unit: 'year' })
    })

    it('a non-Gregorian calendar counts its own months', () => {
        expect(
            lateness('2026-08-01', 0, '2026-09-30', 'ethiopian').late
        ).toEqual({
            count: 2,
            unit: 'month',
        })
        expect(
            lateness('2026-08-01', 0, '2026-09-30', 'gregorian').late
        ).toEqual({
            count: 8,
            unit: 'week',
        })
    })
})
