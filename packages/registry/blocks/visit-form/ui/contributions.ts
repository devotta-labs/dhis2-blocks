import {
    createContext,
    useCallback,
    useContext,
    useEffect,
    useRef,
    useState,
    useSyncExternalStore,
} from 'react'
import type { ImportReport } from '@/components/event-form'
import type { VisitContributed } from '../lib/merge'
import type {
    VisitFormEnrollments,
    VisitFormEvents,
    VisitFormVisit,
} from '../lib/reads'
import { useVisitFormContext } from './context'

export type {
    VisitFormEnrollment,
    VisitFormEnrollments,
    VisitFormEvents,
    VisitFormFormRead,
    VisitFormOpenEvent,
    VisitFormVisit,
} from '../lib/reads'

/** What a part of the page adds to the visit's one import. */
export interface VisitFormContribution {
    /** True while the part holds something not yet saved; counts toward `onDirtyChange` and lets Save send. */
    dirty: boolean
    /** Called on Save and Complete after the forms are collected. */
    collect(
        status: 'ACTIVE' | 'COMPLETED'
    ): ({ ok: true } & VisitContributed) | { ok: false; focus(): void }
    /** Errors of a refused import that name this contribution's objects. */
    placeReport(report: ImportReport): void
    /** The import that held this contribution's objects was saved. */
    markSaved(): void
}

/** `set` with `key` in it or not. */
export const toggled = (
    set: ReadonlySet<string>,
    key: string,
    on: boolean
): ReadonlySet<string> => {
    if (set.has(key) === on) {
        return set
    }
    const next = new Set(set)
    if (on) {
        next.add(key)
    } else {
        next.delete(key)
    }
    return next
}

/** Internal: the parts' contributions, in the order they joined, and whether any is dirty. */
export const useContributions = () => {
    const parts = useRef(
        new Map<string, { readonly current: VisitFormContribution }>()
    )
    const [dirtyIds, setDirtyIds] = useState<ReadonlySet<string>>(new Set())
    const markPartDirty = useCallback(
        (id: string, dirty: boolean) =>
            setDirtyIds((ids) => toggled(ids, id, dirty)),
        []
    )
    const contribute = useCallback(
        (id: string, part: { readonly current: VisitFormContribution }) => {
            parts.current.set(id, part)
            return () => {
                if (parts.current.get(id) === part) {
                    parts.current.delete(id)
                    markPartDirty(id, false)
                }
            }
        },
        [markPartDirty]
    )
    return { parts, partsDirty: dirtyIds.size > 0, contribute, markPartDirty }
}

/** Joins a part's objects to the visit's one import, under `id`, for as long as the part is mounted. */
export const useVisitFormContribution = (
    id: string,
    contribution: VisitFormContribution
) => {
    const { contribute, markPartDirty } = useVisitFormContext()
    const latest = useRef(contribution)
    useEffect(() => {
        latest.current = contribution
    })
    useEffect(() => contribute(id, latest), [contribute, id])
    useEffect(
        () => markPartDirty(id, contribution.dirty),
        [markPartDirty, id, contribution.dirty]
    )
}

const NO_READS =
    "This visit's source gives nothing to read: its session has no reads"

/** Per programme, the enrolment the visit uses: the one she is in, or the one it is starting, its id already made. */
export const useVisitFormEnrollments = (): VisitFormEnrollments => {
    const { reads } = useVisitFormContext()
    if (reads === undefined) {
        throw new Error(NO_READS)
    }
    return reads.enrollments
}

/** Per programme, what the save leaves scheduled: her open scheduled events no form fills, and a new enrolment's own. */
export const useVisitFormEvents = (): VisitFormEvents => {
    const { reads } = useVisitFormContext()
    if (reads === undefined) {
        throw new Error(NO_READS)
    }
    return reads.events
}

/** The visit: its date, clinic, settings, the record it stands on and the forms on the page. */
export const useVisitFormVisit = (): VisitFormVisit => {
    const { reads } = useVisitFormContext()
    if (reads === undefined) {
        throw new Error(NO_READS)
    }
    return reads.visit
}

/** Internal: each form's committed values by its event id, which `useVisitFormValue` subscribes to one at a time. */
export interface VisitFormValueStore {
    get(eventId: string, dataElementId: string): string | undefined
    /** Without values the form is gone. */
    set(eventId: string, values?: Readonly<Record<string, string>>): void
    subscribe(listener: () => void): () => void
}

export const createValueStore = (): VisitFormValueStore => {
    const held = new Map<string, Readonly<Record<string, string>>>()
    const listeners = new Set<() => void>()
    return {
        get: (eventId, dataElementId) => held.get(eventId)?.[dataElementId],
        set: (eventId, values) => {
            if (values === undefined) {
                held.delete(eventId)
            } else {
                held.set(eventId, values)
            }
            for (const listener of listeners) {
                listener()
            }
        },
        subscribe: (listener) => {
            listeners.add(listener)
            return () => {
                listeners.delete(listener)
            }
        },
    }
}

/** Apart from the visit's context, so a part reading one value does not re-render with the visit. */
export const VisitFormValuesContext = createContext<VisitFormValueStore | null>(
    null
)

/** A form's committed value of one data element, re-rendering only when that value changes. */
export const useVisitFormValue = (
    eventId: string,
    dataElementId: string
): string | undefined => {
    const store = useContext(VisitFormValuesContext)
    if (!store) {
        throw new Error('Visit form parts must be rendered inside VisitForm')
    }
    const read = () => store.get(eventId, dataElementId)
    return useSyncExternalStore(store.subscribe, read, read)
}
