import { useClinic } from '@/clinic/ClinicGate'
import { useVisitClient } from '@/clinic/client'
import { ErrorAlert } from '@/components/dhis2/ui/alert'
import { Button } from '@/components/dhis2/ui/button'
import { Skeleton } from '@/components/dhis2/ui/skeleton'
import { personRecordQueryOptions } from '@/components/visit-form'
import i18n from '@dhis2/d2-i18n'
import { useQuery } from '@tanstack/react-query'
import { Measurements } from './Measurements'
import { PastVisits } from './PastVisits'
import { usePerson } from './PersonLayout'
import { StartVisit } from './StartVisit'

/** Her page: starting a visit, her latest measurements and the visits she has had. */
export function PersonPage() {
    const person = usePerson()
    const clinic = useClinic()
    const client = useVisitClient()
    const record = useQuery(personRecordQueryOptions(client, person))

    if (record.status === 'pending') {
        return (
            <div aria-busy="true" className="flex flex-col gap-4">
                <span className="sr-only">{i18n.t('Loading')}</span>
                <Skeleton className="h-28 w-full" />
                <Skeleton className="h-40 w-full" />
            </div>
        )
    }
    if (record.status === 'error') {
        return (
            <ErrorAlert title={i18n.t('Her record could not be loaded')}>
                <Button
                    variant="secondary"
                    size="sm"
                    onClick={() => void record.refetch()}
                >
                    {i18n.t('Try again')}
                </Button>
            </ErrorAlert>
        )
    }
    return (
        <div className="flex flex-col gap-8">
            <StartVisit
                person={person}
                clinic={clinic.id}
                events={record.data.events}
            />
            <Measurements person={person} events={record.data.events} />
            <PastVisits person={person} events={record.data.events} />
        </div>
    )
}
