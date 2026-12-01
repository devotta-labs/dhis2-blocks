import { VISIT_TEMPLATES, stageId, stageName } from '@/clinic/catalogue'
import { todayIso } from '@/components/dhis2-value-types'
import { hasVisitOn, visitOf, type PersonEvent } from '@/components/visit-form'
import { paths } from '@/paths'
import i18n from '@dhis2/d2-i18n'
import { useId } from 'react'
import { Link } from 'react-router-dom'
import { inFormOrder } from './visits'

const tile =
    'flex h-full flex-col gap-1 rounded-dhis2-md border border-dhis2-border-strong bg-dhis2-background px-4 py-3 text-dhis2-foreground no-underline hover:border-dhis2-selected-strong hover:bg-dhis2-selected focus-visible:outline-3 focus-visible:outline-dhis2-ring'

/** A visit from one of the clinic's templates; with forms already recorded today, going back into today's visit instead. */
export function StartVisit({
    person,
    clinic,
    events,
}: {
    person: string
    clinic: string
    events: readonly PersonEvent[]
}) {
    const headingId = useId()
    const today = todayIso()
    const todays = hasVisitOn(events, clinic, today)
        ? inFormOrder(visitOf(events, clinic, today))
        : []
    return (
        <section aria-labelledby={headingId} className="flex flex-col gap-3">
            <h2 id={headingId} className="m-0 text-lg font-semibold">
                {todays.length > 0
                    ? i18n.t("Today's visit")
                    : i18n.t('Start a visit')}
            </h2>
            {todays.length > 0 ? (
                <div className="grid gap-3 sm:grid-cols-3">
                    <Link to={paths.visit(person, today)} className={tile}>
                        <span className="text-base font-semibold">
                            {i18n.t("Continue today's visit")}
                        </span>
                        <span className="text-sm text-dhis2-muted-foreground">
                            {todays
                                .map(({ programStage }) =>
                                    stageName(programStage)
                                )
                                .join(' · ')}
                        </span>
                    </Link>
                </div>
            ) : (
                <ul className="m-0 grid list-none gap-3 p-0 sm:grid-cols-3">
                    {VISIT_TEMPLATES.map((template) => (
                        <li key={template.id}>
                            <Link
                                to={paths.visit(person, today, {
                                    start: template.id,
                                })}
                                className={tile}
                            >
                                <span className="text-base font-semibold">
                                    {template.name}
                                </span>
                                {template.stages.length === 0 ? null : (
                                    <span className="text-sm text-dhis2-muted-foreground">
                                        {template.stages
                                            .map((code) =>
                                                stageName(stageId(code))
                                            )
                                            .join(' · ')}
                                    </span>
                                )}
                            </Link>
                        </li>
                    ))}
                </ul>
            )}
        </section>
    )
}
