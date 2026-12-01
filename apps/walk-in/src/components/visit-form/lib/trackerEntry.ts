import type { VisitAttribute, VisitProgram, VisitStage } from '../api/types'

/** One stacked form. */
export interface TrackerEntry {
    /** The stored event's uid, else the one made for the form, which its new event is created under. */
    key: string
    program: VisitProgram
    stage: VisitStage
    /** The stored event the form edits: one of this visit, or a scheduled one. */
    eventId?: string
    /** Her active enrolment; absent when the form starts her care. */
    enrollmentId?: string
    /** Whether DHIS2 holds this form's event as part of the visit; until then it can be removed. */
    saved: boolean
    /** The day DHIS2 holds its event on, once it holds one with a date. */
    occurredAt?: string
    /** Whether the form is shown: a saved one opens when asked. */
    open: boolean
}

/** The enrolment a form in a programme she is not in brings with it. */
export interface NewCare {
    enrollmentId: string
    /** The ids of the events it schedules by itself, by stage id. */
    eventIds: Readonly<Record<string, string>>
    program: VisitProgram
    /** The mandatory attributes she has no value for. */
    missing: readonly VisitAttribute[]
    values: Readonly<Record<string, string>>
}

/** The incident date's key among a new enrolment's values. */
export const INCIDENT = 'incidentDate'
