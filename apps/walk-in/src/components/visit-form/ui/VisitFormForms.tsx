import i18n from '@dhis2/d2-i18n'
import { IconCalendar16, IconChevronRight16 } from '@dhis2/ui-icons'
import { useEffect, useMemo, useState } from 'react'
import { Badge } from '@/components/dhis2/ui/badge'
import { Button } from '@/components/dhis2/ui/button'
import { cn } from '@/components/dhis2/ui/cn'
import {
    Popover,
    PopoverContent,
    PopoverTrigger,
} from '@/components/dhis2/ui/popover'
import { formatDhis2Value } from '@/components/dhis2-value-display'
import { ValueInput } from '@/components/dhis2-value-input'
import {
    EventForm,
    EventFormFeedback,
    EventFormFields,
    EventFormNotes,
    EventFormSummary,
    useEventFormController,
} from '@/components/event-form'
import type { EventFormOutlineSection } from '@/components/event-form'
import { formCounts } from '../lib/places'
import type { VisitAsk, VisitEntry } from '../source/types'
import { visitBadges } from './badges'
import { askFieldId, entryTitle, useVisitFormContext } from './context'
import { FormName } from './FormName'

const AS_IS = { escapeValue: false }

const DATE = { valueType: 'DATE' }

/** How the forms are set apart: a rule above each heading, or each form its own sheet. */
type VisitFormFormsLook = 'rules' | 'sheets'

const STACKED =
    'mb-1 shadow-[0_1px_2px_color-mix(in_srgb,var(--dhis2-foreground)_6%,transparent),0_4px_0_-1px_var(--dhis2-background),0_4px_0_0_var(--dhis2-border)]'

const AskFields = ({ ask }: { ask: VisitAsk }) => {
    const { formId, settings, answer } = useVisitFormContext()
    return (
        <div className="flex flex-col gap-4 print:hidden">
            <p className="m-0 text-sm text-dhis2-muted-foreground">
                {ask.caption}
            </p>
            {ask.fields.map(
                ({ id, label, valueType, options, value, error }) => (
                    <ValueInput
                        key={id}
                        id={askFieldId(formId, ask.id, id)}
                        field={{ valueType, ...(options && { options }) }}
                        settings={settings}
                        label={label}
                        value={value}
                        onChange={(next) => answer(ask.id, id, next ?? '')}
                        required
                        messages={
                            error === undefined
                                ? []
                                : [{ tone: 'error', text: error }]
                        }
                    />
                )
            )}
        </div>
    )
}

const SheetStatus = ({
    entry,
    sections,
}: {
    entry: VisitEntry
    sections: readonly EventFormOutlineSection[]
}) => {
    if (!entry.open) {
        return (
            <span className="text-sm text-dhis2-muted-foreground print:hidden">
                {i18n.t('Saved')}
            </span>
        )
    }
    const badges = visitBadges(formCounts({ sections }))
    return badges.length === 0 ? null : (
        <span className="flex flex-wrap items-center gap-1 print:hidden">
            {badges.map((badge) => (
                <Badge key={badge} variant="outline">
                    {badge}
                </Badge>
            ))}
        </span>
    )
}

const EntryDate = ({
    entry,
    look,
}: {
    entry: VisitEntry
    look: VisitFormFormsLook
}) => {
    const { formId, date, settings, dateOf, setEntryDate } =
        useVisitFormContext()
    const [open, setOpen] = useState(false)
    const day = dateOf(entry)
    if (day === '') return null
    const formatted = formatDhis2Value(day, DATE, {
        calendar: settings.calendar,
    })
    const form = entryTitle(entry)
    return (
        <>
            <Popover open={open} onOpenChange={setOpen}>
                <PopoverTrigger
                    render={
                        <Button
                            type="button"
                            variant="ghost"
                            size="sm"
                            className={cn(
                                'print:hidden',
                                day === date
                                    ? 'font-normal text-dhis2-muted-foreground'
                                    : 'font-semibold text-dhis2-foreground'
                            )}
                            aria-label={i18n.t('Date of {{form}}: {{date}}', {
                                nsSeparator: '::',
                                interpolation: AS_IS,
                                form,
                                date: formatted,
                            })}
                        />
                    }
                >
                    <IconCalendar16 />
                    {formatted}
                </PopoverTrigger>
                <PopoverContent align="end" className="w-64">
                    <ValueInput
                        id={`${formId}-${entry.key}-date`}
                        field={DATE}
                        settings={settings}
                        label={i18n.t('Date of {{form}}', {
                            nsSeparator: '::',
                            interpolation: AS_IS,
                            form,
                        })}
                        value={day}
                        onChange={(value, problem) => {
                            if (value && problem === undefined) {
                                setEntryDate(entry.key, value)
                                setOpen(false)
                            }
                        }}
                        required
                    />
                </PopoverContent>
            </Popover>
            {look === 'sheets' || day !== date ? (
                <span className="hidden text-sm text-dhis2-muted-foreground print:inline">
                    {i18n.t('Date: {{date}}', {
                        nsSeparator: '::',
                        interpolation: AS_IS,
                        date: formatted,
                    })}
                </span>
            ) : null}
        </>
    )
}

const Entry = ({
    entry,
    look,
    headingLevel,
}: {
    entry: VisitEntry
    look: VisitFormFormsLook
    headingLevel: 2 | 3
}) => {
    const Heading = headingLevel === 3 ? 'h3' : 'h2'
    const {
        formId,
        outlines,
        asks,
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
        printing,
        dateOf,
        printHeader,
    } = useVisitFormContext()
    const controller = useEventFormController()
    useEffect(() => bind(entry.key, controller), [bind, entry.key, controller])
    const [folded, setFolded] = useState(false)
    const { key, programId, programStageId, newEnrollment } = entry
    const titleId = `${formId}-${key}-title`
    const focusHere = focusKey === key
    useEffect(() => {
        if (focusHere) {
            setFolded(false)
            document.getElementById(titleId)?.focus()
        }
    }, [focusHere, focusSeq, titleId])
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
    const enrollment = newEnrollment?.enrollment
    const enrolledAt = newEnrollment?.enrolledAt
    const occurredAt = newEnrollment?.occurredAt
    const enrolment = useMemo(
        () =>
            enrollment === undefined ||
            enrolledAt === undefined ||
            occurredAt === undefined
                ? undefined
                : { enrollment, enrolledAt, occurredAt },
        [enrollment, enrolledAt, occurredAt]
    )
    const earlier = useMemo(
        () => history?.(programId, key),
        [history, programId, key]
    )
    const ask = asks.find(({ entryKeys }) => entryKeys[0] === key)
    const title = entryTitle(entry)
    const shown = entry.open && !folded
    useEffect(() => {
        setUnfolded(key, shown)
        return () => setUnfolded(key, false)
    }, [setUnfolded, key, shown])
    const bodyId = `${formId}-${key}-body`
    const note = formNote?.({
        programId,
        programStageId,
        eventId: entry.eventId ?? (entry.saved ? key : undefined),
    })
    const noteId =
        note === undefined || note === null || note === false || note === ''
            ? undefined
            : `${formId}-${key}-note`
    const sheets = look === 'sheets'
    const bodyShows = shown || printing !== undefined
    const contextId = `${formId}-${key}-context`
    return (
        <section
            aria-labelledby={sheets ? `${titleId} ${contextId}` : titleId}
            className={
                sheets
                    ? `flex flex-col rounded-dhis2-md border border-dhis2-border bg-dhis2-background print:rounded-none print:border-0 print:shadow-none print:not-first:break-before-page ${bodyShows ? 'shadow-xs' : STACKED}`
                    : 'flex flex-col gap-4 border-t border-dhis2-border pt-4'
            }
        >
            {sheets && printHeader ? (
                <div className="hidden text-sm print:block print:pb-1">
                    {printHeader}
                </div>
            ) : null}
            <div
                className={
                    sheets
                        ? `flex flex-wrap items-center gap-2 px-4 py-2.5 print:px-0${bodyShows ? ' border-b border-dashed border-dhis2-border' : ''}`
                        : 'flex flex-wrap items-center gap-1'
                }
            >
                <Heading
                    className={
                        sheets
                            ? 'm-0 flex min-w-48 flex-1 flex-wrap items-center gap-2 text-base font-semibold text-dhis2-foreground'
                            : 'm-0 min-w-48 flex-1 text-base font-semibold text-dhis2-foreground'
                    }
                >
                    <button
                        type="button"
                        id={titleId}
                        aria-expanded={shown}
                        aria-controls={bodyId}
                        aria-describedby={noteId}
                        onClick={() => {
                            if (!entry.open) {
                                openEntry(key)
                            }
                            setFolded(shown)
                        }}
                        className={
                            sheets
                                ? 'group -mx-1.5 flex max-w-full min-w-0 cursor-pointer items-center gap-1.5 rounded-md border-0 bg-transparent px-1.5 py-1 text-start font-[inherit] text-[length:inherit] text-[color:inherit] hover:bg-dhis2-accent focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-dhis2-ring focus-visible:outline-solid'
                                : 'group -mx-1.5 flex w-full cursor-pointer items-center gap-1.5 rounded-md border-0 bg-transparent px-1.5 py-1 text-start font-[inherit] text-[length:inherit] text-[color:inherit] hover:bg-dhis2-accent focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-dhis2-ring focus-visible:outline-solid'
                        }
                    >
                        <span
                            aria-hidden="true"
                            className="flex shrink-0 text-dhis2-muted-foreground transition-transform print:hidden duration-100 group-aria-expanded:rotate-90 motion-reduce:transition-none rtl:-scale-x-100 rtl:group-aria-expanded:-rotate-90"
                        >
                            <IconChevronRight16 />
                        </span>
                        {sheets ? (
                            <span className="min-w-0 wrap-anywhere">
                                <FormName name={entry.title} />
                            </span>
                        ) : (
                            <span className="min-w-0 flex-1 wrap-anywhere">
                                <FormName name={entry.title} />{' '}
                                <span className="font-normal text-dhis2-muted-foreground">
                                    · {entry.context}
                                </span>
                            </span>
                        )}
                    </button>
                    {sheets ? ' ' : null}
                    {sheets ? (
                        <span
                            id={contextId}
                            className="max-w-full shrink-0 rounded-dhis2-sm bg-dhis2-neutral-fill px-1.5 py-0.5 text-xs font-normal wrap-anywhere text-dhis2-foreground"
                        >
                            <span className="sr-only">· </span>
                            {entry.context}
                        </span>
                    ) : null}
                </Heading>
                {sheets ? (
                    <SheetStatus
                        entry={entry}
                        sections={outlines.get(key)?.sections ?? []}
                    />
                ) : null}
                <EntryDate entry={entry} look={look} />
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
                        className="print:hidden"
                        aria-label={i18n.t('Edit {{form}}', {
                            nsSeparator: '::',
                            interpolation: AS_IS,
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
                        className="print:hidden"
                        aria-label={i18n.t('Remove {{form}}', {
                            nsSeparator: '::',
                            interpolation: AS_IS,
                            form: title,
                        })}
                        onClick={() => remove(key)}
                    >
                        {i18n.t('Remove')}
                    </Button>
                )}
            </div>
            <div
                id={bodyId}
                hidden={!bodyShows}
                className={
                    sheets
                        ? 'flex flex-col gap-4 px-4 py-4 print:px-0'
                        : 'flex flex-col gap-4'
                }
            >
                {ask === undefined ? null : <AskFields ask={ask} />}
                {entry.open ? (
                    <EventForm
                        programId={programId}
                        programStageId={programStageId}
                        orgUnitId={entry.orgUnitId}
                        eventId={entry.eventId}
                        newEventId={key}
                        enrollmentId={entry.enrollmentId}
                        newEnrollment={enrolment}
                        trackedEntityId={entry.trackedEntityId}
                        occurredAt={dateOf(entry) || undefined}
                        controller={controller}
                        history={earlier}
                        confirmSaved="off"
                        headingLevel={headingLevel === 3 ? 4 : 3}
                        onOutlineChange={(outline) => setOutline(key, outline)}
                        onValuesChange={(held) => values.set(key, held)}
                        onDirtyChange={(dirty) => setFormDirty(key, dirty)}
                    >
                        <div className="contents print:hidden">
                            <EventFormFields />
                            <EventFormFeedback />
                            <EventFormNotes />
                        </div>
                        <EventFormSummary
                            className="hidden print:block"
                            blank={printing === 'blank'}
                        />
                    </EventForm>
                ) : null}
            </div>
        </section>
    )
}

/**
 * The visit's forms, stacked, each a section under a heading of its name and programme, whose button folds it; a
 * saved one opens when asked. `headingLevel` (2, the default, or 3) is that heading's level, the forms' own sections a
 * level below. In print each form is its summary: what was recorded, or blank to fill by hand.
 *
 * `look` sets the forms apart: `rules` (the default) draws a rule above each heading; `sheets` draws each form as its
 * own sheet, the programme beside the name, `Saved` or its counts beside the heading, a folded one stacked on a
 * second sheet. In print each sheet starts a page, under the visit's `printHeader`, and the visit date prints only on
 * the sheets. Either way each form's day is on its heading row.
 */
export const VisitFormForms = ({
    look = 'rules',
    headingLevel = 2,
}: {
    look?: VisitFormFormsLook
    headingLevel?: 2 | 3
}) => {
    const { entries } = useVisitFormContext()
    return entries.length === 0 ? null : (
        <div
            data-look={look}
            className={
                look === 'sheets' ? 'flex flex-col gap-3' : 'flex flex-col'
            }
        >
            {entries.map((entry) => (
                <Entry
                    key={entry.key}
                    entry={entry}
                    look={look}
                    headingLevel={headingLevel}
                />
            ))}
        </div>
    )
}
