import { createContext, useContext } from 'react'
import type { ValueSettings } from '@/components/dhis2-value-types'
import type { EventFormFlag } from '@/components/event-form'
import type {
    PersonEvent,
    PersonRecord,
    VisitEntry,
    VisitProgram,
} from '@/components/visit-form'

export interface VisitViewerContextValue {
    /** The visit's day, `YYYY-MM-DD`. */
    date: string
    settings: ValueSettings
    /** The visit's stored forms, in the source's order. */
    entries: readonly VisitEntry[]
    /** Each form's event as DHIS2 holds it, by entry key; empty under a source without `reads`. */
    stored: ReadonlyMap<string, PersonEvent>
    /** Her record; absent under a source without `reads`. */
    record?: PersonRecord
    /** The clinic's programmes with their stages, for names; empty under a source without `reads`. */
    programs: readonly VisitProgram[]
    /** The visit's heading level; its forms are one deeper. */
    headingLevel: 2 | 3
    /** What each form's rules flag now, by entry key, once the form has loaded. */
    flags: ReadonlyMap<string, readonly EventFormFlag[]>
    reportFlags(key: string, flags: readonly EventFormFlag[] | undefined): void
    /** The prefix of the viewer's ids. */
    viewerId: string
    /** Whether the heading opens and closes the visit. */
    collapsible: boolean
    /** Whether the visit shows; always while it is not collapsible. */
    open: boolean
    toggle(): void
}

export const VisitViewerContext = createContext<VisitViewerContextValue | null>(
    null
)

export const useVisitViewerContext = () => {
    const value = useContext(VisitViewerContext)
    if (value === null) {
        throw new Error('Place this inside <VisitViewer>.')
    }
    return value satisfies VisitViewerContextValue
}
