import { createContext, useContext } from 'react'
import type { ReactNode } from 'react'
import type {
    EventFormController,
    EventFormHistory,
    EventFormOutlineState,
} from '@/components/event-form'
import type { ValueSettings } from '@/components/dhis2-value-types'
import type { VisitAttribute, VisitProgram, VisitStage } from '../api/types'
import type { AddableStage } from '../lib/addable'
import type { VisitReads } from '../lib/reads'
import type {
    VisitFormContribution,
    VisitFormValueStore,
} from './contributions'

/** One stacked form. */
export interface VisitEntry {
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

/** What stopped the last Save or Complete. */
export interface VisitProblem {
    kind: 'blocked' | 'refused'
    attempt: 'save' | 'complete'
    /** The forms to look at, by key. */
    keys: readonly string[]
    /** What no form owns: DHIS2's reason and the errors of her enrolment or of no object. */
    lines: readonly string[]
}

/** A Save or Complete held back, by a form or a part: a new one for each attempt. */
export interface VisitHeld {
    attempt: 'save' | 'complete'
}

/** The form a `formNote` is asked about. */
export interface VisitFormNoteFor {
    programId: string
    programStageId: string
    /**
     * The stored event the form edits, a scheduled one included; for a new form, once saved, the id it was created
     * under (as in `useVisitFormVisit().forms`). Absent for a form with no stored event.
     */
    eventId?: string
}

/** The incident date's key among a new enrolment's values. */
export const INCIDENT = 'incidentDate'

/** Internal: the parts read their visit through it. */
export interface VisitFormValue {
    formId: string
    trackedEntityId: string
    orgUnitId: string
    date: string
    onDateChange?(date: string): void
    settings: ValueSettings
    entries: readonly VisitEntry[]
    /** What the add menu offers now. */
    addable: readonly AddableStage[]
    adding: boolean
    setAdding(adding: boolean): void
    add(stage: AddableStage): void
    /**
     * Adds the form of a scheduled event of hers, or unfolds and focuses it when it is on the page. False when it did
     * neither: the event is not one `useVisitFormEvents` marks `addable`.
     */
    addScheduled(eventId: string): boolean
    /** Adds a new form of a stage the menu offers, or unfolds and focuses the one a non-repeatable stage has. */
    addStage(programStageId: string): void
    remove(key: string): void
    openEntry(key: string): void
    /** The key of the form to focus once it is shown, after it was added. */
    focusKey: string | undefined
    /** Counts each request to focus, so asking again for the form that has focus focuses it again. */
    focusSeq: number
    /** By programme id. */
    newCare: ReadonlyMap<string, NewCare>
    setNewCareValue(programId: string, id: string, value: string): void
    /** What is said under a new enrolment's fields, by `<programme id>/<field id>`. */
    newCareErrors: ReadonlyMap<string, string>
    bind(key: string, controller: EventFormController): () => void
    setFormDirty(key: string, dirty: boolean): void
    /** Joins a part's contribution, by id, until the returned function is called. */
    contribute(
        id: string,
        part: { readonly current: VisitFormContribution }
    ): () => void
    markPartDirty(id: string, dirty: boolean): void
    /** What the parts read of the visit. */
    reads: VisitReads
    /** Each open form's committed values, by entry key. */
    values: VisitFormValueStore
    history?(programId: string, eventId: string): EventFormHistory
    formNote?(form: VisitFormNoteFor): ReactNode
    /** Each open form's latest outline, by entry key. */
    outlines: ReadonlyMap<string, EventFormOutlineState>
    setOutline(key: string, outline: EventFormOutlineState): void
    /** The keys of the forms whose fields show: open, and not folded. */
    unfolded: ReadonlySet<string>
    setUnfolded(key: string, unfolded: boolean): void
    problem: VisitProblem | undefined
    /** The last Save or Complete, while it is held back. */
    held: VisitHeld | undefined
    focusEntry(key: string): void
    busy: 'save' | 'complete' | undefined
    /** What the last Save or Complete did, while nothing changed since: it saved, or found nothing to save. */
    said: 'saved' | 'nothing' | undefined
    /** The warnings Complete asks about, while it asks. */
    confirming: readonly string[] | undefined
    save(status?: 'COMPLETED'): void
    onCancel?(): void
    confirmComplete(): void
    cancelComplete(): void
}

export const VisitFormContext = createContext<VisitFormValue | null>(null)

export const useVisitFormContext = (): VisitFormValue => {
    const context = useContext(VisitFormContext)
    if (!context) {
        throw new Error('Visit form parts must be rendered inside VisitForm')
    }
    return context
}

/** The heading of a stacked form: the form's name, then its programme. */
export const entryTitle = ({ stage, program }: VisitEntry) =>
    `${stage.name} · ${program.name}`

/** The id of a new enrolment's field. */
export const newCareFieldId = (formId: string, programId: string, id: string) =>
    `${formId}-${programId}-${id}`
