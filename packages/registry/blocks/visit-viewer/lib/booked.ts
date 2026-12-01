import { storedDay } from '@/components/dhis2-value-display'
import type { PersonEvent, PersonRecord } from '@/components/visit-form'

/**
 * Her events booked in the same sitting as the visit, soonest first: not the visit's own, scheduled after the visit's
 * day, and created on a day one of the visit's events was created on. DHIS2 does not link a booking to the visit that
 * made it, so the day it was typed in stands for the sitting. `date` is the visit's day; days are compared as stored,
 * `YYYY-MM-DD`.
 */
export const bookedWith = (
    record: Pick<PersonRecord, 'events'>,
    visitEvents: readonly PersonEvent[],
    date: string
) => {
    const own = new Set(visitEvents.map(({ event }) => event))
    const sittings = new Set(
        visitEvents.flatMap(({ createdAt }) => {
            const day = storedDay(createdAt ?? '')
            return day === undefined ? [] : [day]
        })
    )
    const scheduledDay = ({ scheduledAt }: PersonEvent) =>
        storedDay(scheduledAt ?? '') ?? ''
    return record.events
        .filter((event) => {
            const created = storedDay(event.createdAt ?? '')
            return (
                !own.has(event.event) &&
                scheduledDay(event) > date &&
                created !== undefined &&
                sittings.has(created)
            )
        })
        .sort((a, b) => scheduledDay(a).localeCompare(scheduledDay(b)))
}
