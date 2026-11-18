import { addToIsoDay } from '@/components/dhis2-value-types'
import { storedDay, type Dhis2Calendar } from '@/components/dhis2-value-display'

export interface Lateness {
    state: 'upcoming' | 'today' | 'late' | 'missed'
    /** Set for `late` and `missed`: whole units past the date. */
    late?: { count: number; unit: 'day' | 'week' | 'month' | 'year' }
}

/**
 * How a booking stands today: upcoming, today, late (past, within
 * `lateAfterDays`) or missed (further past). Counted in days under 2 weeks,
 * weeks under 2 months, months under 2 years, then years.
 */
export const lateness = (
    scheduledAt: string,
    lateAfterDays: number,
    today: string,
    calendar: Dhis2Calendar
): Lateness => {
    const due = storedDay(scheduledAt) ?? scheduledAt
    if (due > today) {
        return { state: 'upcoming' }
    }
    if (due === today) {
        return { state: 'today' }
    }
    const add = (duration: Parameters<typeof addToIsoDay>[1]) =>
        addToIsoDay(due, duration, calendar)
    const steps = {
        day: (n: number) => ({ days: n }),
        week: (n: number) => ({ days: 7 * n }),
        month: (n: number) => ({ months: n }),
        year: (n: number) => ({ years: n }),
    }
    let unit: keyof typeof steps = 'year'
    if (add({ days: 14 }) > today) {
        unit = 'day'
    } else if (add({ months: 2 }) > today) {
        unit = 'week'
    } else if (add({ years: 2 }) > today) {
        unit = 'month'
    }
    const sum = (n: number) => add(steps[unit](n))
    // shortcut: counted by adding, since the library has no difference between two dates; upgrade when it has one (filed upstream).
    let count = 1
    while (sum(count + 1) <= today) {
        count++
    }
    return {
        state: today > add({ days: lateAfterDays }) ? 'missed' : 'late',
        late: { count, unit },
    }
}
