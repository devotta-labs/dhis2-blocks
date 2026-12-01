import { buttonVariants } from '@/components/dhis2/ui/button'
import { cn } from '@/components/dhis2/ui/cn'
import {
    VisitViewer,
    VisitViewerBooked,
    VisitViewerEmpty,
    VisitViewerFlags,
    VisitViewerForms,
    VisitViewerHeader,
} from '@/components/visit-viewer'
import { RouteProblem } from '@/frame/RouteProblem'
import { paths } from '@/paths'
import { usePerson } from '@/person/PersonLayout'
import i18n from '@dhis2/d2-i18n'
import { Link, useParams } from 'react-router-dom'
import { useFreshEvents } from './useFreshEvents'
import { useVisitClinic } from './useVisitClinic'

/** Her visit on the route's date, read, with editing it and printing it beside its heading. */
export function VisitRecordPage() {
    const person = usePerson()
    const { date } = useParams()
    const { orgUnitId, named } = useVisitClinic()
    useFreshEvents()

    if (date === undefined) return <RouteProblem missing />
    return (
        <VisitViewer trackedEntityId={person} orgUnitId={orgUnitId} date={date}>
            <VisitViewerHeader>
                <Link
                    to={paths.visit(person, date, { clinic: named })}
                    className={cn(
                        buttonVariants({ variant: 'default' }),
                        'print:hidden'
                    )}
                >
                    {i18n.t('Edit visit')}
                </Link>
                <button
                    type="button"
                    className={cn(
                        buttonVariants({ variant: 'secondary' }),
                        'print:hidden'
                    )}
                    onClick={() => window.print()}
                >
                    {i18n.t('Print')}
                </button>
            </VisitViewerHeader>
            <VisitViewerFlags />
            <VisitViewerForms />
            <VisitViewerBooked />
            <VisitViewerEmpty />
        </VisitViewer>
    )
}
