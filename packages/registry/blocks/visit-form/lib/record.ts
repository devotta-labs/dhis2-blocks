import type { PersonRecord } from '../api/types'

/**
 * The record a visit stands on after a read of her: `fresh` for every programme that loaded, and `held`'s events for
 * the programmes `fresh` could not read. Undefined while one of `offered` has never been read, since a missing event
 * could offer a form that takes one event a second time.
 */
export const visitRecord = (
    held: PersonRecord | undefined,
    fresh: PersonRecord,
    offered: readonly string[]
): PersonRecord | undefined => {
    if (!offered.some((program) => fresh.unavailable.includes(program))) {
        return fresh
    }
    if (held === undefined) {
        return undefined
    }
    return {
        ...fresh,
        events: [
            ...fresh.events,
            ...held.events.filter(({ program }) =>
                fresh.unavailable.includes(program)
            ),
        ],
    }
}
