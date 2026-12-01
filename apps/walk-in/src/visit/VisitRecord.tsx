import { stageName } from '@/clinic/catalogue'
import { useVisitClient } from '@/clinic/client'
import { useFormatDate } from '@/clinic/dates'
import { ErrorAlert } from '@/components/dhis2/ui/alert'
import { Skeleton } from '@/components/dhis2/ui/skeleton'
import { storedDay } from '@/components/dhis2-value-display'
import { EventForm, EventFormSummary } from '@/components/event-form'
import {
    personRecordQueryOptions,
    visitOf,
    type PersonEvent,
} from '@/components/visit-form'
import { inFormOrder } from '@/person/visits'
import i18n from '@dhis2/d2-i18n'
import { IconCheckmarkCircle16 } from '@dhis2/ui-icons'
import { useQuery } from '@tanstack/react-query'
import { useId } from 'react'

function Completed({ event }: { event: PersonEvent }) {
    if (event.status !== 'COMPLETED') return null
    return (
        <span className="inline-flex items-center gap-1 text-sm text-dhis2-success [&_svg]:fill-current">
            <IconCheckmarkCircle16 />
            {event.completedBy === undefined
                ? i18n.t('Completed')
                : i18n.t('Completed by {{user}}', {
                      user: event.completedBy,
                      interpolation: { escapeValue: false },
                  })}
        </span>
    )
}

function StoredForm({ event, date }: { event: PersonEvent; date: string }) {
    const headingId = useId()
    return (
        <article
            aria-labelledby={headingId}
            className="flex flex-col gap-3 rounded-dhis2-md border border-dhis2-border-strong bg-dhis2-background p-4 break-inside-avoid print:border-dhis2-border"
        >
            <div className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1">
                <h3 id={headingId} className="m-0 text-base font-semibold">
                    {stageName(event.programStage)}
                </h3>
                <Completed event={event} />
            </div>
            <EventForm
                programId={event.program}
                programStageId={event.programStage}
                orgUnitId={event.orgUnit}
                eventId={event.event}
                enrollmentId={event.enrollment}
                occurredAt={storedDay(event.occurredAt ?? '') ?? date}
                blame="off"
                headingLevel={4}
            >
                <EventFormSummary />
            </EventForm>
        </article>
    )
}

/** One visit, read: its date and how many forms, then each stored form as what was recorded in it. */
export function VisitRecord({
    trackedEntityId,
    orgUnitId,
    date,
}: {
    trackedEntityId: string
    orgUnitId: string
    date: string
}) {
    const client = useVisitClient()
    const record = useQuery(personRecordQueryOptions(client, trackedEntityId))
    const formatDate = useFormatDate()
    const headingId = useId()

    const events =
        record.data === undefined
            ? []
            : inFormOrder(visitOf(record.data.events, orgUnitId, date))
    const loading =
        record.status === 'pending' ||
        (events.length === 0 && record.isFetching)

    const content = () => {
        if (loading) {
            return (
                <div aria-busy="true" className="flex flex-col gap-3">
                    <span className="sr-only">{i18n.t('Loading')}</span>
                    <Skeleton className="h-32 w-full" />
                    <Skeleton className="h-32 w-full" />
                </div>
            )
        }
        if (record.status === 'error') {
            return (
                <ErrorAlert title={i18n.t('The visit could not be loaded')} />
            )
        }
        if (events.length === 0) {
            return (
                <p className="m-0 text-sm text-dhis2-muted-foreground">
                    {i18n.t('Nothing recorded on this date')}
                </p>
            )
        }
        return events.map((event) => (
            <StoredForm key={event.event} event={event} date={date} />
        ))
    }

    return (
        <section aria-labelledby={headingId} className="flex flex-col gap-4">
            <div className="flex flex-col gap-0.5">
                <h2 id={headingId} className="m-0 text-xl font-semibold">
                    {i18n.t('Visit on {{date}}', {
                        date: formatDate(date),
                        interpolation: { escapeValue: false },
                    })}
                </h2>
                {loading || events.length === 0 ? null : (
                    <p className="m-0 text-sm text-dhis2-muted-foreground">
                        {events.length === 1
                            ? i18n.t('1 form')
                            : i18n.t('{{count}} forms', {
                                  count: events.length,
                              })}
                    </p>
                )}
            </div>
            {content()}
        </section>
    )
}
