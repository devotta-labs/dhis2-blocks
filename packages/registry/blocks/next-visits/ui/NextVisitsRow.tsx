import i18n from '@dhis2/d2-i18n'
import { useId, useRef, useState } from 'react'
import { flushSync } from 'react-dom'
import { Button } from '@/components/dhis2/ui/button'
import { Checkbox } from '@/components/dhis2/ui/checkbox'
import {
    Field,
    FieldDescription,
    FieldLabel,
} from '@/components/dhis2/ui/field'
import { formatCalendarDate } from '@/components/dhis2-value-display'
import { ValueInput } from '@/components/dhis2-value-input'
import { DueLateness } from '@/components/due-and-missed'
import { generateUid } from '@/components/event-form'
import {
    useVisitFormContribution,
    useVisitFormEnrollments,
    useVisitFormEvents,
    useVisitFormVisit,
} from '@/components/visit-form'
import type { PersonRecord } from '@/components/visit-form'
import { nextVisit } from '@/components/visit-schedule'
import type { ScheduleProgram } from '@/components/visit-schedule'
import { rowOf } from '../lib/row'
import type { NextVisitRow } from '../lib/row'
import { heldDate, rowDirty, rowSends } from '../lib/send'
import type { RowEdit } from '../lib/send'
import { useRowFacts } from './useRowFacts'

const DATE = { valueType: 'DATE' }
const AS_IS = { interpolation: { escapeValue: false } }

/** The step's text, which names the row with its programme. */
const stepText = (row: NextVisitRow, asked: boolean) => {
    switch (row.kind) {
        case 'nothingNext':
            return i18n.t('Nothing next.')
        case 'waiting':
            return row.step.label
        case 'onRequest':
            return asked
                ? i18n.t('{{label}} · {{reason}}', { ...row.step, ...AS_IS })
                : row.step.label
        case 'booked':
            return row.reason === undefined
                ? row.step.label
                : i18n.t('{{label}} · {{reason}}', {
                      label: row.step.label,
                      reason: row.reason,
                      ...AS_IS,
                  })
        case 'suggested':
            return i18n.t('{{label}} · {{reason}}', {
                label: row.step.label,
                reason: row.reason,
                ...AS_IS,
            })
    }
}

/** One programme's next visit: what is booked or suggested, a date to change it, or Close when nothing is next. */
export const NextVisitsRow = ({ program }: { program: ScheduleProgram }) => {
    const { programId } = program
    const visit = useVisitFormVisit()
    const enrollments = useVisitFormEnrollments()
    const enrollment = enrollments.get(programId)
    const events = useVisitFormEvents()
    const open = events.get(programId) ?? []
    const offered = visit.programs.find(({ id }) => id === programId)
    const facts = useRowFacts(program)
    const row =
        enrollment && offered
            ? rowOf({
                  result: nextVisit(program, facts),
                  open,
                  program: offered,
                  enrollment,
                  record: visit.record,
                  offerClose:
                      program.kind === 'sequence' && !!program.offerClose,
              })
            : undefined

    const id = useId()
    const dateId = `${id}-date`
    const [kept, setKept] = useState(generateUid)
    // Once her record holds the kept id for another booking, a new booking needs a new id.
    const newEventId = kept
    if (
        visit.record.events.some(({ event }) => event === kept) &&
        !(row?.kind === 'booked' && row.booking.eventId === kept)
    ) {
        setKept(generateUid())
    }
    const [edit, setEdit] = useState<RowEdit>()
    // What the last save sent, until her record is read again: a second save sends it again, not the suggestion.
    const [saved, setSaved] = useState<{
        edit?: RowEdit
        record: PersonRecord
    }>()
    const [held, setHeld] = useState(false)
    const [errors, setErrors] = useState<string[]>([])
    const collected = useRef<{
        edit?: RowEdit
        used?: RowEdit
        record: PersonRecord
    }>()
    const book = useRef<HTMLButtonElement>(null)
    const used =
        edit ?? (saved?.record === visit.record ? saved.edit : undefined)
    const sends = (each: NextVisitRow) =>
        enrollment &&
        rowSends({
            row: each,
            edit: used,
            programId,
            newEventId,
            visit,
            enrollment,
            open,
        })

    useVisitFormContribution(`next-visits:${programId}`, {
        dirty: row !== undefined && rowDirty(row, edit),
        collect: () => {
            setErrors([])
            const result = row && sends(row)
            if (!result) {
                return { ok: true }
            }
            if (!result.ok) {
                setHeld(true)
                return {
                    ok: false,
                    focus: () => document.getElementById(dateId)?.focus(),
                }
            }
            collected.current = { edit, used, record: visit.record }
            return result
        },
        placeReport: (report) =>
            setErrors(
                report.validationReport.errorReports.map(
                    ({ message }) => message
                )
            ),
        markSaved: () => {
            const sent = collected.current
            if (sent === undefined) {
                return
            }
            setSaved({ edit: sent.used, record: sent.record })
            // An edit made while it was sending stays.
            setEdit((now) => (now === sent.edit ? undefined : now))
            setHeld(false)
        },
    })

    if (row === undefined || offered === undefined) {
        return null
    }
    const asked = row.kind === 'onRequest' && used?.asked === true
    const name = offered.name
    const blocked = held && sends(row)?.ok === false
    const messages = [
        ...(blocked ? [i18n.t('Pick a day after the visit.')] : []),
        ...errors,
    ].map((text) => ({ tone: 'error' as const, text }))
    const dated =
        row.kind !== 'nothingNext' && (row.kind !== 'onRequest' || asked)
    const differs =
        row.kind === 'suggested' && !!used?.date && used.date !== row.date

    return (
        <div
            role="group"
            aria-labelledby={`${id}-program ${id}-step`}
            className="flex flex-col gap-2 border-t border-dhis2-border py-3"
        >
            <div className="flex flex-wrap items-baseline gap-x-3 gap-y-1 text-sm">
                <strong id={`${id}-program`} className="font-semibold">
                    {name}
                </strong>
                <span id={`${id}-step`}>{stepText(row, asked)}</span>
                {row.kind === 'booked' && (
                    <>
                        <span>{i18n.t('Booked')}</span>
                        <DueLateness
                            scheduledAt={row.booking.scheduledAt}
                            calendar={visit.settings.calendar}
                            today={visit.date}
                        />
                    </>
                )}
                {row.kind === 'suggested' && <span>{i18n.t('Suggested')}</span>}
                {row.kind === 'waiting' && (
                    <span>
                        {i18n.t(
                            'No suggestion: the date it counts from is not recorded.'
                        )}
                    </span>
                )}
                {row.kind === 'onRequest' && !asked && (
                    <span>{i18n.t('Not booked.')}</span>
                )}
            </div>
            {dated && (
                <div className="flex flex-wrap items-end gap-2">
                    <ValueInput
                        id={dateId}
                        field={DATE}
                        settings={visit.settings}
                        label={i18n.t('Date')}
                        value={
                            used?.date === undefined ? heldDate(row) : used.date
                        }
                        description={
                            differs
                                ? i18n.t('Suggested {{date}}', {
                                      date: formatCalendarDate(
                                          row.date,
                                          visit.settings.calendar
                                      ),
                                      ...AS_IS,
                                  })
                                : undefined
                        }
                        messages={messages}
                        onChange={(value, problem) =>
                            setEdit({
                                ...used,
                                date: problem ? null : (value ?? ''),
                            })
                        }
                    />
                    {asked && (
                        <Button
                            variant="secondary"
                            onClick={() => {
                                flushSync(() => setEdit({}))
                                book.current?.focus()
                            }}
                        >
                            {i18n.t("Don't book")}
                        </Button>
                    )}
                </div>
            )}
            {row.kind === 'onRequest' && !asked && (
                <Button
                    ref={book}
                    variant="secondary"
                    className="self-start"
                    aria-label={i18n.t('Book a date for {{program}}', {
                        program: name,
                        ...AS_IS,
                    })}
                    onClick={() => {
                        flushSync(() => setEdit({ ...used, asked: true }))
                        document.getElementById(dateId)?.focus()
                    }}
                >
                    {i18n.t('Book a date')}
                </Button>
            )}
            {row.kind === 'nothingNext' && row.closable && (
                <Field orientation="horizontal" className="flex-wrap">
                    <Checkbox
                        id={`${id}-close`}
                        checked={used?.close === true}
                        onCheckedChange={(close) => setEdit({ ...used, close })}
                    />
                    <FieldLabel htmlFor={`${id}-close`}>
                        {i18n.t('Close {{program}}', {
                            program: name,
                            ...AS_IS,
                        })}
                    </FieldLabel>
                    <FieldDescription className="basis-full">
                        {i18n.t(
                            'Any bookings left open in it are marked skipped.'
                        )}
                    </FieldDescription>
                </Field>
            )}
            {!dated && errors.length > 0 && (
                <ul className="m-0 list-none p-0 text-sm text-dhis2-destructive">
                    {errors.map((text) => (
                        <li key={text}>{text}</li>
                    ))}
                </ul>
            )}
        </div>
    )
}
