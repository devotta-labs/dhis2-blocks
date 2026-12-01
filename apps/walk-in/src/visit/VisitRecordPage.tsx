import { buttonVariants } from '@/components/dhis2/ui/button'
import { RouteProblem } from '@/frame/RouteProblem'
import { paths } from '@/paths'
import { usePerson } from '@/person/PersonLayout'
import i18n from '@dhis2/d2-i18n'
import { Link, useParams } from 'react-router-dom'
import { useFreshEvents } from './useFreshEvents'
import { useVisitClinic } from './useVisitClinic'
import { VisitRecord } from './VisitRecord'

/** Her visit on the route's date, read, with editing it and printing it beside its heading. */
export function VisitRecordPage() {
    const person = usePerson()
    const { date } = useParams()
    const { orgUnitId, named } = useVisitClinic()
    useFreshEvents()

    if (date === undefined) return <RouteProblem missing />
    return (
        <div className="grid gap-x-4 gap-y-3 sm:grid-cols-[minmax(0,1fr)_auto]">
            <div className="min-w-0 sm:row-span-2">
                <VisitRecord
                    trackedEntityId={person}
                    orgUnitId={orgUnitId}
                    date={date}
                />
            </div>
            <div className="row-start-1 flex gap-2 sm:col-start-2 print:hidden">
                <Link
                    to={paths.visit(person, date, { clinic: named })}
                    className={buttonVariants({ variant: 'default' })}
                >
                    {i18n.t('Edit visit')}
                </Link>
                <button
                    type="button"
                    className={buttonVariants({ variant: 'secondary' })}
                    onClick={() => window.print()}
                >
                    {i18n.t('Print')}
                </button>
            </div>
        </div>
    )
}
