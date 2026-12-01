import i18n from '@dhis2/d2-i18n'
import { IconCheckmarkCircle16 } from '@dhis2/ui-icons'
import { useQueryClient } from '@tanstack/react-query'
import { useEffect, useState } from 'react'
import type { ReactNode } from 'react'
import { cn } from '@/components/dhis2/ui/cn'
import { formatDhis2Value } from '@/components/dhis2-value-display'
import {
    EventForm,
    EventFormSummary,
    eventFormQueryKeys,
    useEventFormFlags,
} from '@/components/event-form'
import type { EventFormFlag } from '@/components/event-form'
import type { PersonEvent, VisitEntry } from '@/components/visit-form'
import { useVisitViewerContext } from './context'
import { ProgrammeTag } from './ProgrammeTag'

const FlagReporter = ({ entryKey }: { entryKey: string }) => {
    const { reportFlags } = useVisitViewerContext()
    const flags = useEventFormFlags()
    const said = JSON.stringify(flags)
    useEffect(() => {
        // SAFETY: `said` is the form's flags, written as JSON just above.
        const parsed = JSON.parse(said) as EventFormFlag[]
        reportFlags(entryKey, parsed)
        return () => reportFlags(entryKey, undefined)
    }, [said, entryKey, reportFlags])
    return null
}

const FreshlyRead = ({
    eventId,
    children,
}: {
    eventId: string
    children: ReactNode
}) => {
    const queryClient = useQueryClient()
    const [fresh, setFresh] = useState(false)
    useEffect(() => {
        queryClient.removeQueries({
            queryKey: eventFormQueryKeys.event(eventId),
        })
        setFresh(true)
    }, [queryClient, eventId])
    return fresh ? children : null
}

const Completed = ({ event }: { event: PersonEvent }) =>
    event.status === 'COMPLETED' ? (
        <span className="flex flex-wrap items-center gap-x-1 text-sm">
            <span
                data-slot="visit-viewer-completed"
                className="inline-flex items-center gap-1 font-medium text-dhis2-success"
            >
                <span aria-hidden="true" className="flex">
                    <IconCheckmarkCircle16 />
                </span>
                {i18n.t('Completed')}
            </span>
            {event.completedBy ? (
                <span className="text-dhis2-muted-foreground">
                    {i18n.t('by {{user}}', {
                        user: event.completedBy,
                        nsSeparator: '::',
                        interpolation: { escapeValue: false },
                    })}
                </span>
            ) : null}
        </span>
    ) : null

const Notes = ({ event }: { event: PersonEvent }) => {
    const { settings, headingLevel } = useVisitViewerContext()
    const Heading = headingLevel === 2 ? 'h4' : 'h5'
    const notes = event.notes ?? []
    if (notes.length === 0) {
        return null
    }
    return (
        <div className="flex max-w-[70ch] flex-col gap-1 text-sm">
            <Heading className="m-0 text-sm font-semibold text-dhis2-foreground">
                {i18n.t('Notes')}
            </Heading>
            <ul className="m-0 flex list-none flex-col gap-2 p-0">
                {notes.map((note) => (
                    <li key={note.note} className="flex flex-col gap-0.5">
                        <p className="m-0 whitespace-pre-wrap text-dhis2-foreground">
                            {note.value}
                        </p>
                        <p className="m-0 text-dhis2-muted-foreground">
                            {note.createdBy?.displayName ?? note.storedBy}
                            {note.storedAt === undefined ? null : (
                                <>
                                    {' · '}
                                    <time dateTime={note.storedAt}>
                                        {formatDhis2Value(
                                            note.storedAt,
                                            { valueType: 'DATETIME' },
                                            { calendar: settings.calendar }
                                        )}
                                    </time>
                                </>
                            )}
                        </p>
                    </li>
                ))}
            </ul>
        </div>
    )
}

const Form = ({ entry }: { entry: VisitEntry }) => {
    const { date, settings, stored, headingLevel, viewerId } =
        useVisitViewerContext()
    const event = stored.get(entry.key)
    const headingId = `${viewerId}-${entry.key}-heading`
    const Heading = headingLevel === 2 ? 'h3' : 'h4'
    const dated =
        entry.occurredAt !== undefined && entry.occurredAt !== date
            ? formatDhis2Value(
                  entry.occurredAt,
                  { valueType: 'DATE' },
                  { calendar: settings.calendar }
              )
            : undefined
    return (
        <section
            aria-labelledby={headingId}
            className="flex flex-col gap-3 border-t border-dhis2-border pt-3"
        >
            <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
                <Heading
                    id={headingId}
                    className="m-0 flex min-w-0 flex-wrap items-center gap-2 text-base font-semibold text-dhis2-foreground"
                >
                    <span className="min-w-0 wrap-anywhere">{entry.title}</span>{' '}
                    <ProgrammeTag name={entry.context} />
                </Heading>
                {dated === undefined ? null : (
                    <span className="text-sm text-dhis2-muted-foreground">
                        {i18n.t('Dated {{date}}', {
                            date: dated,
                            interpolation: { escapeValue: false },
                        })}
                    </span>
                )}
                {event === undefined ? null : <Completed event={event} />}
            </div>
            <FreshlyRead eventId={entry.eventId ?? entry.key}>
                <EventForm
                    programId={entry.programId}
                    programStageId={entry.programStageId}
                    orgUnitId={entry.orgUnitId}
                    trackedEntityId={entry.trackedEntityId}
                    eventId={entry.eventId ?? entry.key}
                    enrollmentId={entry.enrollmentId}
                    occurredAt={entry.occurredAt}
                    blame="off"
                    className="max-w-none"
                    headingLevel={headingLevel === 2 ? 4 : 5}
                >
                    <EventFormSummary flags columns />
                    <FlagReporter entryKey={entry.key} />
                </EventForm>
            </FreshlyRead>
            {event === undefined ? null : <Notes event={event} />}
        </section>
    )
}

/**
 * Each stored form of the visit: a section under its stage's heading with the programme beside it, its own date when
 * it is not the visit's, `Completed` and by whom, what was recorded with what the rules flag, and its notes. While a
 * collapsible visit is closed the forms are hidden, and stay loaded.
 */
export const VisitViewerForms = ({ className }: { className?: string }) => {
    const { entries, open, viewerId } = useVisitViewerContext()
    return entries.length === 0 ? null : (
        <div
            id={`${viewerId}-forms`}
            data-slot="visit-viewer-forms"
            hidden={!open}
            className={cn(open ? 'flex flex-col gap-4' : 'hidden', className)}
        >
            {entries.map((entry) => (
                <Form key={entry.key} entry={entry} />
            ))}
        </div>
    )
}
