import type { ValueSettings } from '@/components/dhis2-value-types'
import type { ImportReport, TrackerEventPayload } from '@/components/event-form'
import type { VisitContributed } from '../lib/merge'
import type { VisitReads } from '../lib/reads'

/** Whose visit, where and when: what `VisitForm`'s props say, live. */
export interface VisitSubject {
    trackedEntityId: string
    orgUnitId: string
    date: string
    addEventId?: string
    offerStage?(stage: { programId: string; programStageId: string }): boolean
}

export interface VisitSource<Loaded = unknown> {
    /** Reads what the visit stands on. */
    useLoad(subject: VisitSubject): VisitLoad<Loaded>
    /** The visit being built; mounted once `useLoad` is ready, with what it loaded. */
    useSession(subject: VisitSubject, loaded: Loaded): VisitSession
}

export type VisitLoad<Loaded> =
    | { status: 'loading' }
    | { status: 'failed'; message: string }
    | {
          status: 'ready'
          /** The same value from render to render while it is the same read; a new one says the visit was read again. */
          loaded: Loaded
          /** Shown above the visit, as a warning. */
          notice?: string
      }

/** One form on the page: what `EventForm` needs, and how it is named. */
export interface VisitEntry {
    /** The id its event is stored under: a stored event's own, else one made for the form. */
    key: string
    /** The stage's name. */
    title: string
    /** The programme's name, said beside it. */
    context: string
    programId: string
    programStageId: string
    /** Whose form, and where. Forms of one visit may differ. */
    trackedEntityId: string
    orgUnitId: string
    eventId?: string
    enrollmentId?: string
    /** The enrolment the save starts with this form, which the form's rules see. */
    newEnrollment?: {
        enrollment: string
        enrolledAt: string
        occurredAt: string
    }
    saved: boolean
    /** The day its stored event happened on, `YYYY-MM-DD`; absent until DHIS2 holds it with a date. */
    occurredAt?: string
    open: boolean
}

export interface VisitAddable {
    id: string
    title: string
    context: string
}

export interface VisitAdded {
    key: string
    /** False when the form was on the page and was opened. */
    added: boolean
}

/** One field an ask shows. */
export interface VisitAskField {
    id: string
    label: string
    valueType: string
    options?: readonly { code: string; name: string }[]
    value?: string
    error?: string
}

/** What forms ask above their fields before the visit can be saved, such as what starting care needs. */
export interface VisitAsk {
    id: string
    /** The forms it applies to, in page order; the first shows it. */
    entryKeys: readonly string[]
    caption: string
    fields: readonly VisitAskField[]
}

export interface VisitAskProblem {
    askId: string
    fieldId: string
}

export interface VisitSession {
    settings: ValueSettings
    entries: readonly VisitEntry[]
    /** What the add menu offers now, in its order. */
    addable: readonly VisitAddable[]
    add(id: string): string | undefined
    addScheduled(eventId: string): VisitAdded | undefined
    addStage(programStageId: string): VisitAdded | undefined
    remove(key: string): void
    /** Opens a saved form for editing. May be called for several forms in one pass. */
    open(key: string): void
    asks: readonly VisitAsk[]
    answer(askId: string, fieldId: string, value: string): void
    /** A Save or Complete starts: earlier refusals are dropped and the asks say what they lack from now on. */
    begin(): readonly VisitAskProblem[]
    /** What the asks lack or DHIS2 refused, now. */
    lacking(): readonly VisitAskProblem[]
    save(request: VisitSaveRequest): Promise<VisitSaveResult>
    /** What parts placed in the visit read. A source without enrolments and scheduled events leaves it out. */
    reads?: VisitReads
}

export interface VisitSaveRequest {
    status: 'COMPLETED' | undefined
    /** The new and changed forms, in page order. */
    forms: readonly { key: string; event: TrackerEventPayload }[]
    /** What the parts add, in the order they joined. */
    contributed: readonly VisitContributed[]
}

export type VisitSaveResult =
    | { ok: true; eventIds: string[]; enrollmentIds: string[] }
    | {
          ok: false
          /** Each form's own errors, by key, for its fields. */
          forms: ReadonlyMap<string, ImportReport>
          /** Each part's own errors, by its place in `contributed`. */
          parts: readonly ImportReport[]
          /** The forms to look at. */
          keys: readonly string[]
          /** What no form or part owns. */
          lines: readonly string[]
      }
