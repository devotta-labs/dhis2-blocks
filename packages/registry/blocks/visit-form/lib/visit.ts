import type { PersonEvent } from '../api/types'

/** The events of one visit: at the clinic, with a visit date on the visit's day. */
export const visitOf = (
    events: readonly PersonEvent[],
    orgUnitId: string,
    date: string
): PersonEvent[] =>
    events.filter(
        (event) =>
            event.orgUnit === orgUnitId &&
            event.occurredAt?.slice(0, 10) === date
    )

export const hasVisitOn = (
    events: readonly PersonEvent[],
    orgUnitId: string,
    date: string
): boolean => visitOf(events, orgUnitId, date).length > 0
