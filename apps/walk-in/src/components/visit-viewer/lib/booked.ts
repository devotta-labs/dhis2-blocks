import { storedDay } from '@/components/dhis2-value-display'
import type { PersonEvent, PersonRecord } from '@/components/visit-form'

const AHEAD = new Set(['SCHEDULE', 'OVERDUE'])

/**
 * Her events booked in the same sitting as the visit and still ahead, soonest first: not the visit's own, scheduled
 * after the visit's day, with no visit date and neither skipped nor cancelled, and created on a day the visit was typed
 * in. DHIS2 does not link a booking to the visit that made it, so the day it was typed in stands for the sitting: each
 * day, on or after the visit's, that one of the visit's events was created on. An event of the visit created before
 * its day was itself booked then, and says nothing of this sitting. `date` is the visit's day; days are compared as
 * stored, `YYYY-MM-DD`.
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
            return day === undefined || day < date ? [] : [day]
        })
    )
    const scheduledDay = ({ scheduledAt }: PersonEvent) =>
        storedDay(scheduledAt ?? '') ?? ''
    return record.events
        .filter((event) => {
            const created = storedDay(event.createdAt ?? '')
            return (
                !own.has(event.event) &&
                event.occurredAt === undefined &&
                AHEAD.has(event.status) &&
                scheduledDay(event) > date &&
                created !== undefined &&
                sittings.has(created)
            )
        })
        .sort((a, b) => scheduledDay(a).localeCompare(scheduledDay(b)))
}
