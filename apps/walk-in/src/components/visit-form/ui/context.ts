import { createContext, useContext } from 'react'
import type { ReactNode } from 'react'
import type {
    EventFormController,
    EventFormHistory,
    EventFormOutlineState,
} from '@/components/event-form'
import type { ValueSettings } from '@/components/dhis2-value-types'
import type { VisitReads } from '../lib/reads'
import type { VisitAddable, VisitAsk, VisitEntry } from '../source/types'
import type {
    VisitFormContribution,
    VisitFormValueStore,
} from './contributions'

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

/** Internal: the parts read their visit through it. */
export interface VisitFormValue {
    formId: string
    date: string
    onDateChange?(date: string): void
    settings: ValueSettings
    entries: readonly VisitEntry[]
    /** What the add menu offers now. */
    addable: readonly VisitAddable[]
    adding: boolean
    setAdding(adding: boolean): void
    add(id: string): void
    /**
     * Adds the form of a scheduled event of hers, or unfolds and focuses it when it is on the page. False when it did
     * neither: the event is not one `useVisitFormEvents` marks `addable`.
     */
    addScheduled(eventId: string): boolean
    /** Adds a new form of a stage the menu offers, or unfolds and focuses the one a non-repeatable stage has. */
    addStage(programStageId: string): void
    remove(key: string): void
    openEntry(key: string): void
    /**
     * The day a form's event is dated: its own when given one, else its stored day, else the visit's; empty for a saved
     * form with no stored day, which keeps its own date field.
     */
    dateOf(entry: VisitEntry): string
    /** Gives a form its own day; its stored day, or for a new form the visit's, makes it follow again. */
    setEntryDate(key: string, date: string): void
    /** The key of the form to focus once it is shown, after it was added. */
    focusKey: string | undefined
    /** Counts each request to focus, so asking again for the form that has focus focuses it again. */
    focusSeq: number
    /** What forms ask above their fields before the visit can be saved. */
    asks: readonly VisitAsk[]
    answer(askId: string, fieldId: string, value: string): void
    bind(key: string, controller: EventFormController): () => void
    setFormDirty(key: string, dirty: boolean): void
    /** Joins a part's contribution, by id, until the returned function is called. */
    contribute(
        id: string,
        part: { readonly current: VisitFormContribution }
    ): () => void
    markPartDirty(id: string, dirty: boolean): void
    /** What the parts read of the visit; absent when the source gives nothing to read. */
    reads?: VisitReads
    /** Each open form's committed values, by entry key. */
    values: VisitFormValueStore
    history?(programId: string, eventId: string): EventFormHistory
    formNote?(form: VisitFormNoteFor): ReactNode
    printHeader?: ReactNode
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
    /** The print being prepared or shown: every form shows meanwhile, as a record or blank. */
    printing: 'record' | 'blank' | undefined
    /** Opens every form, waits for each to load, then prints. */
    print(mode: 'record' | 'blank'): void
    onCancel?(): void
    confirmComplete(): void
    cancelComplete(): void
}

export const VisitFormContext = createContext<VisitFormValue | null>(null)

export const useVisitFormContext = () => {
    const context = useContext(VisitFormContext)
    if (!context) {
        throw new Error('Visit form parts must be rendered inside VisitForm')
    }
    return context
}

/** The heading of a stacked form: the form's name, then its programme. */
export const entryTitle = ({ title, context }: VisitEntry) =>
    `${title} · ${context}`

/** The id of an ask's field. */
export const askFieldId = (formId: string, askId: string, fieldId: string) =>
    `${formId}-${askId}-${fieldId}`
