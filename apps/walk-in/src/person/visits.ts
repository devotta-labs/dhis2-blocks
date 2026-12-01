import {
    dataElementId,
    optionName,
    stageIds,
    stageOrder,
} from '@/clinic/catalogue'
import { storedDay } from '@/components/dhis2-value-display'
import type { PersonEvent } from '@/components/visit-form'

/** One visit: her forms at one clinic on one day. */
export interface Visit {
    orgUnit: string
    date: string
    events: PersonEvent[]
}

/** Her forms in the order the add menu lists them, then by when they were made. */
export const inFormOrder = (events: readonly PersonEvent[]) =>
    [...events].sort(
        (a, b) =>
            stageOrder(a.programStage) - stageOrder(b.programStage) ||
            (a.createdAt ?? '').localeCompare(b.createdAt ?? '')
    )

/** Her recorded forms grouped into visits, the newest first. */
export const visitsOf = (events: readonly PersonEvent[]) => {
    const visits = new Map<string, Visit>()
    for (const event of events) {
        const date = storedDay(event.occurredAt ?? '')
        if (date === undefined) continue
        const key = `${event.orgUnit}/${date}`
        const visit = visits.get(key) ?? {
            orgUnit: event.orgUnit,
            date,
            events: [],
        }
        visit.events.push(event)
        visits.set(key, visit)
    }
    return [...visits.values()]
        .map((visit) => ({ ...visit, events: inFormOrder(visit.events) }))
        .sort((a, b) => b.date.localeCompare(a.date))
}

const valueIn = (
    events: readonly PersonEvent[],
    stage: string,
    code: string
) => {
    const element = dataElementId(code)
    for (const event of events) {
        if (event.programStage !== stage) continue
        const found = event.dataValues.find(
            ({ dataElement, value }) => dataElement === element && value !== ''
        )
        if (found !== undefined) return optionName(element, found.value)
    }
    return undefined
}

/** What the visit was about, in a few words: the diagnosis, else the main complaint. */
export const headlineOf = (events: readonly PersonEvent[]) =>
    valueIn(events, stageIds.DIAGNOSIS, 'WLK_DIAGNOSIS') ??
    valueIn(events, stageIds.REASON, 'WLK_COMPLAINT')
