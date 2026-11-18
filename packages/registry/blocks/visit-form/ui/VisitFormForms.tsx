import i18n from '@dhis2/d2-i18n'
import { IconChevronRight16 } from '@dhis2/ui-icons'
import { useEffect, useMemo, useState } from 'react'
import { Button } from '@/components/dhis2/ui/button'
import { ValueInput } from '@/components/dhis2-value-input'
import {
    EventForm,
    EventFormFeedback,
    EventFormFields,
    EventFormNotes,
    useEventFormController,
} from '@/components/event-form'
import {
    entryTitle,
    INCIDENT,
    newCareFieldId,
    useVisitFormContext,
} from './context'
import type { NewCare, VisitEntry } from './context'

// Labels are shown as written, not HTML-escaped.
const AS_IS = { nsSeparator: '::', interpolation: { escapeValue: false } }

/** What starting her care in the programme asks: the incident date when the programme shows one, and what she lacks. */
const NewCareFields = ({ care }: { care: NewCare }) => {
    const { formId, settings, newCareErrors, setNewCareValue } =
        useVisitFormContext()
    const { program } = care
    const field = (
        id: string,
        label: string,
        valueType: string,
        options?: readonly { code: string; name: string }[]
    ) => {
        const error = newCareErrors.get(`${program.id}/${id}`)
        return (
            <ValueInput
                key={id}
                id={newCareFieldId(formId, program.id, id)}
                field={{ valueType, ...(options && { options }) }}
                settings={settings}
                label={label}
                value={care.values[id]}
                onChange={(value) =>
                    setNewCareValue(program.id, id, value ?? '')
                }
                required
                messages={
                    error === undefined ? [] : [{ tone: 'error', text: error }]
                }
            />
        )
    }
    return (
        <div className="flex flex-col gap-4">
            <p className="m-0 text-sm text-dhis2-muted-foreground">
                {i18n.t('Starts care in {{program}}', {
                    ...AS_IS,
                    program: program.name,
                })}
            </p>
            {program.displayIncidentDate
                ? field(INCIDENT, i18n.t('Incident date'), 'DATE')
                : null}
            {care.missing.map(({ id, name, valueType, options }) =>
                field(id, name, valueType, options)
            )}
        </div>
    )
}

const Entry = ({ entry }: { entry: VisitEntry }) => {
    const {
        formId,
        orgUnitId,
        trackedEntityId,
        date,
        entries,
        newCare,
        focusKey,
        focusSeq,
        problem,
        focusEntry,
        bind,
        remove,
        openEntry,
        setFormDirty,
        history,
        formNote,
        setOutline,
        setUnfolded,
        values,
    } = useVisitFormContext()
    const controller = useEventFormController()
    useEffect(() => bind(entry.key, controller), [bind, entry.key, controller])
    // Folded by the user: the form stays mounted, so what it holds stays.
    const [folded, setFolded] = useState(false)
    const { key, program, stage, enrollmentId } = entry
    const titleId = `${formId}-${key}-title`
    const focusHere = focusKey === key
    useEffect(() => {
        if (focusHere) {
            setFolded(false)
            document.getElementById(titleId)?.focus()
        }
    }, [focusHere, focusSeq, titleId])
    // Each Save or Complete that stops at a folded form unfolds it, so what
    // stops it shows. Its fields were hidden when focus moved, so the form
    // that takes focus takes it again once they show.
    const [seen, setSeen] = useState(problem)
    const [refocus, setRefocus] = useState(false)
    if (problem !== seen) {
        setSeen(problem)
        if (folded && problem?.keys.includes(key)) {
            setFolded(false)
            setRefocus(problem.kind === 'blocked' && problem.keys[0] === key)
        }
    }
    useEffect(() => {
        if (refocus) {
            setRefocus(false)
            focusEntry(key)
        }
    }, [refocus, focusEntry, key])
    const care =
        enrollmentId === undefined ? newCare.get(program.id) : undefined
    const incident = care?.values[INCIDENT]
    const enrolment = useMemo(
        () =>
            care && {
                enrollment: care.enrollmentId,
                enrolledAt: date,
                occurredAt:
                    program.displayIncidentDate && incident ? incident : date,
            },
        [care?.enrollmentId, date, incident, program.displayIncidentDate]
    )
    const earlier = useMemo(
        () => history?.(program.id, key),
        [history, program.id, key]
    )
    // The first form of the programme asks for what starting her care needs.
    const asks =
        care !== undefined &&
        entries.find(
            (each) =>
                each.enrollmentId === undefined &&
                each.program.id === program.id
        )?.key === key
    const title = entryTitle(entry)
    const shown = entry.open && !folded
    useEffect(() => {
        setUnfolded(key, shown)
        // A removed form leaves with it.
        return () => setUnfolded(key, false)
    }, [setUnfolded, key, shown])
    const bodyId = `${formId}-${key}-body`
    const note = formNote?.({
        programId: program.id,
        programStageId: stage.id,
        // A new form's event, once saved, is stored under the id it was created under.
        eventId: entry.eventId ?? (entry.saved ? key : undefined),
    })
    const noteId =
        note === undefined || note === null || note === false || note === ''
            ? undefined
            : `${formId}-${key}-note`
    return (
        <section
            aria-labelledby={titleId}
            // A rule above the heading, rather than a box, sets one form from the next.
            className="flex flex-col gap-4 border-t border-dhis2-border pt-4"
        >
            {/* Wraps, so a long note moves below the heading rather than squeezing it. */}
            <div className="flex flex-wrap items-center gap-1">
                <h2 className="m-0 min-w-48 flex-1 text-base font-semibold text-dhis2-foreground">
                    <button
                        type="button"
                        id={titleId}
                        aria-expanded={shown}
                        aria-controls={bodyId}
                        aria-describedby={noteId}
                        // A saved form shows once opened; its heading opens it, as Edit does.
                        onClick={() => {
                            if (!entry.open) {
                                openEntry(key)
                            }
                            setFolded(shown)
                        }}
                        className="group -mx-1.5 flex w-full cursor-pointer items-center gap-1.5 rounded-md border-0 bg-transparent px-1.5 py-1 text-start font-[inherit] text-[length:inherit] text-[color:inherit] hover:bg-dhis2-accent focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-dhis2-ring focus-visible:outline-solid"
                    >
                        <span
                            aria-hidden="true"
                            className="flex shrink-0 text-dhis2-muted-foreground transition-transform duration-100 group-aria-expanded:rotate-90 motion-reduce:transition-none rtl:-scale-x-100 rtl:group-aria-expanded:-rotate-90"
                        >
                            <IconChevronRight16 />
                        </span>
                        <span className="min-w-0 flex-1 wrap-anywhere">
                            {stage.name}{' '}
                            <span className="font-normal text-dhis2-muted-foreground">
                                · {program.name}
                            </span>
                        </span>
                    </button>
                </h2>
                {noteId === undefined ? null : (
                    <div
                        id={noteId}
                        className="max-w-full min-w-0 text-sm wrap-anywhere text-dhis2-muted-foreground"
                    >
                        {note}
                    </div>
                )}
                {entry.open ? null : (
                    <Button
                        type="button"
                        variant="secondary"
                        size="sm"
                        aria-label={i18n.t('Edit {{form}}', {
                            ...AS_IS,
                            form: title,
                        })}
                        onClick={() => openEntry(key)}
                    >
                        {i18n.t('Edit')}
                    </Button>
                )}
                {entry.saved ? null : (
                    <Button
                        type="button"
                        variant="ghost"
                        size="sm"
                        aria-label={i18n.t('Remove {{form}}', {
                            ...AS_IS,
                            form: title,
                        })}
                        onClick={() => remove(key)}
                    >
                        {i18n.t('Remove')}
                    </Button>
                )}
            </div>
            {/* Kept mounted while folded, so what the form holds stays. */}
            <div id={bodyId} hidden={!shown} className="flex flex-col gap-4">
                {asks ? <NewCareFields care={care} /> : null}
                {entry.open ? (
                    <EventForm
                        programId={program.id}
                        programStageId={stage.id}
                        orgUnitId={orgUnitId}
                        eventId={entry.eventId}
                        newEventId={key}
                        enrollmentId={enrollmentId}
                        newEnrollment={enrolment}
                        trackedEntityId={trackedEntityId}
                        // A saved form keeps its own date, in its own field.
                        // Never empty: an empty date would hide the field and its error.
                        occurredAt={entry.saved ? undefined : date || undefined}
                        controller={controller}
                        history={earlier}
                        confirmSaved="off"
                        headingLevel={3}
                        onOutlineChange={(outline) => setOutline(key, outline)}
                        onValuesChange={(held) => values.set(key, held)}
                        onDirtyChange={(dirty) => setFormDirty(key, dirty)}
                    >
                        <EventFormFields />
                        <EventFormFeedback />
                        <EventFormNotes />
                    </EventForm>
                ) : null}
            </div>
        </section>
    )
}

/**
 * The visit's forms, stacked, each a section under an h2 of its name and programme, whose button folds it; a saved
 * one opens when asked.
 */
export const VisitFormForms = () => {
    const { entries } = useVisitFormContext()
    return entries.length === 0 ? null : (
        <div className="flex flex-col">
            {entries.map((entry) => (
                <Entry key={entry.key} entry={entry} />
            ))}
        </div>
    )
}
