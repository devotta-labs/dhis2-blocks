import type { TrackerEnrollmentPayload } from './enrollment'
import type { VisitEventPayload, VisitImportBody } from './payload'

/** What a part of the page adds to the visit's import. */
export interface VisitContributed {
    events?: readonly VisitEventPayload[]
    enrollments?: readonly TrackerEnrollmentPayload[]
}

const byId = <T extends object>(
    own: readonly T[],
    added: readonly T[],
    id: (each: T) => string
): T[] => {
    const held = new Map(own.map((each) => [id(each), each]))
    for (const each of added) {
        // Shallow: a field the part sends, `dataValues` included, replaces the visit's; one it leaves undefined does not.
        // SAFETY: the entries of a `T` with the undefined ones left out are a partial `T`, which is spread over a whole one.
        const sent = Object.fromEntries(
            Object.entries(each).filter(([, value]) => value !== undefined)
        ) as T
        held.set(id(each), { ...held.get(id(each)), ...sent })
    }
    return [...held.values()]
}

/**
 * The visit's import with the parts' objects in it, one object per id: a part's fields are laid over the visit's
 * object of the same id, parts in order, so a later one wins; objects with new ids are appended.
 */
export const mergeById = (
    visit: VisitImportBody,
    parts: readonly VisitContributed[]
): VisitImportBody => {
    const enrollments = byId(
        visit.enrollments ?? [],
        parts.flatMap((part) => part.enrollments ?? []),
        ({ enrollment }) => enrollment
    )
    return {
        ...(enrollments.length > 0 && { enrollments }),
        events: byId(
            visit.events,
            parts.flatMap((part) => part.events ?? []),
            ({ event }) => event
        ),
    }
}
