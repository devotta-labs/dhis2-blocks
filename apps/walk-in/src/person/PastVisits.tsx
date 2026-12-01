import { clinicName, stageName } from '@/clinic/catalogue'
import { useFormatDay } from '@/clinic/dates'
import type { PersonEvent } from '@/components/visit-form'
import { paths } from '@/paths'
import i18n from '@dhis2/d2-i18n'
import { useId } from 'react'
import { Link } from 'react-router-dom'
import { headlineOf, visitsOf } from './visits'

/** Each visit she has had, the newest first: when, where, the forms recorded and what it was about. */
export function PastVisits({
    person,
    events,
}: {
    person: string
    events: readonly PersonEvent[]
}) {
    const headingId = useId()
    const formatDay = useFormatDay()
    const visits = visitsOf(events)
    return (
        <section aria-labelledby={headingId} className="flex flex-col gap-3">
            <h2 id={headingId} className="m-0 text-lg font-semibold">
                {i18n.t('Past visits')}
            </h2>
            {visits.length === 0 ? (
                <p className="m-0 text-sm text-dhis2-muted-foreground">
                    {i18n.t('No visits recorded')}
                </p>
            ) : (
                <ul className="m-0 flex list-none flex-col gap-2 p-0">
                    {visits.map((visit) => {
                        const headline = headlineOf(visit.events)
                        return (
                            <li key={`${visit.orgUnit}/${visit.date}`}>
                                <Link
                                    to={paths.visitRecord(
                                        person,
                                        visit.date,
                                        visit.orgUnit
                                    )}
                                    className="grid gap-x-6 gap-y-1 rounded-dhis2-md border border-dhis2-border-strong bg-dhis2-background px-4 py-3 text-dhis2-foreground no-underline hover:border-dhis2-selected-strong hover:bg-dhis2-selected focus-visible:outline-3 focus-visible:outline-dhis2-ring sm:grid-cols-[14rem_minmax(0,1fr)]"
                                >
                                    <span className="flex flex-col">
                                        <span className="font-semibold">
                                            {formatDay(visit.date)}
                                        </span>
                                        <span className="text-sm text-dhis2-muted-foreground">
                                            {clinicName(visit.orgUnit)}
                                        </span>
                                    </span>
                                    <span className="flex min-w-0 flex-col">
                                        {headline === undefined ? null : (
                                            <span className="font-medium">
                                                {headline}
                                            </span>
                                        )}
                                        <span className="text-sm text-dhis2-muted-foreground">
                                            {visit.events
                                                .map(({ programStage }) =>
                                                    stageName(programStage)
                                                )
                                                .join(' · ')}
                                        </span>
                                    </span>
                                </Link>
                            </li>
                        )
                    })}
                </ul>
            )}
        </section>
    )
}
