import { clinicName } from '@/clinic/catalogue'
import { cn } from '@/components/dhis2/ui/cn'
import {
    useVisitFormPlaces,
    VisitForm,
    VisitFormActions,
    VisitFormAdd,
    VisitFormDate,
    VisitFormFeedback,
    VisitFormForms,
    VisitFormOutline,
    VisitFormPrint,
} from '@/components/visit-form'
import { LeaveGuard } from '@/frame/LeaveGuard'
import { RouteProblem } from '@/frame/RouteProblem'
import { isVisitRoute, paths } from '@/paths'
import { usePerson } from '@/person/PersonLayout'
import i18n from '@dhis2/d2-i18n'
import { useRef } from 'react'
import { useNavigate, useParams } from 'react-router-dom'
import { StartWith } from './StartWith'
import { useFreshEvents } from './useFreshEvents'
import { useVisitClinic } from './useVisitClinic'

function VisitLayout() {
    const places = useVisitFormPlaces()
    return (
        <div
            className={cn(
                'grid gap-6',
                places > 0 && 'md:grid-cols-[14rem_minmax(0,1fr)]'
            )}
        >
            <VisitFormOutline className="max-md:hidden md:sticky md:top-[calc(var(--person-panel,5rem)+1rem)] md:self-start" />
            <div className="flex min-w-0 flex-col gap-6">
                <VisitFormDate />
                <VisitFormForms look="sheets" />
                <VisitFormAdd />
                <VisitFormFeedback />
                <div className="flex flex-wrap items-center justify-between gap-3 border-t border-dhis2-border-strong pt-4 print:hidden">
                    <VisitFormPrint />
                    <VisitFormActions />
                </div>
            </div>
        </div>
    )
}

/** Recording, or editing, her visit on the route's date at the visit's clinic. */
export function VisitPage() {
    const person = usePerson()
    const { date } = useParams()
    const { orgUnitId, named } = useVisitClinic()
    const navigate = useNavigate()
    const unsaved = useRef(false)
    useFreshEvents()

    if (date === undefined) return <RouteProblem missing />
    return (
        <section className="flex flex-col gap-4">
            <h1 className="m-0 text-xl font-semibold">
                {i18n.t('Visit at {{clinic}}', {
                    clinic: clinicName(orgUnitId),
                    interpolation: { escapeValue: false },
                })}
            </h1>
            <VisitForm
                trackedEntityId={person}
                orgUnitId={orgUnitId}
                date={date}
                onDateChange={(next) =>
                    navigate(paths.visit(person, next, { clinic: named }), {
                        replace: true,
                    })
                }
                onDirtyChange={(dirty) => {
                    unsaved.current = dirty
                }}
                onSaved={() => {
                    unsaved.current = false
                    navigate(paths.visitRecord(person, date, named))
                }}
                onCancel={() => navigate(paths.person(person))}
                className="max-w-none"
            >
                <StartWith />
                <VisitLayout />
            </VisitForm>
            <LeaveGuard
                unsaved={unsaved}
                description={i18n.t(
                    'What you entered on this visit has not been saved.'
                )}
                stays={(pathname) => isVisitRoute(pathname, person)}
            />
        </section>
    )
}
