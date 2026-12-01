import { useDataEngine } from '@dhis2/app-runtime'
import { useQuery } from '@tanstack/react-query'
import { useMemo } from 'react'
import { storedDay } from '@/components/dhis2-value-display'
import { Button, buttonVariants } from '@/components/dhis2/ui/button'
import {
    createVisitFormClient,
    type DataEngineLike,
    personRecordQueryOptions,
} from '@/components/visit-form'
import {
    VisitViewer,
    VisitViewerBooked,
    VisitViewerEmpty,
    VisitViewerFlags,
    VisitViewerForms,
    VisitViewerHeader,
} from '@/components/visit-viewer'

const PERSON = 'Y8aEiTpHSSQ'
const CLINIC = 'm7fBMpmVpSM'

/**
 * The latest visit of a woman in the WHO RMNCH Tracker of the DHIS2 Sierra Leone demo database, at her clinic: the
 * latest day she has a form stored there. Edit and Print sit beside the visit's heading. Replace the ids with ones
 * from your own instance.
 */
export const ReadVisit = () => {
    const engine = useDataEngine()
    const client = useMemo(
        () =>
            createVisitFormClient({
                query: (query, options) =>
                    // SAFETY: the visit form's query is app-runtime's data-query shape, and the client validates every response with its schema.
                    engine.query(
                        query as Parameters<typeof engine.query>[0],
                        options
                    ) as ReturnType<DataEngineLike['query']>,
            }),
        [engine]
    )
    const { data: person } = useQuery(personRecordQueryOptions(client, PERSON))
    if (person === undefined) {
        return <p role="status">Reading her record</p>
    }
    const latest = person.events
        .filter(
            ({ orgUnit, status }) => orgUnit === CLINIC && status !== 'SCHEDULE'
        )
        .flatMap(({ occurredAt }) => storedDay(occurredAt ?? '') ?? [])
        .sort()
        .at(-1)
    if (latest === undefined) {
        return <p>No visit of hers is stored at this clinic.</p>
    }
    return (
        <VisitViewer
            trackedEntityId={PERSON}
            orgUnitId={CLINIC}
            date={latest}
            client={client}
        >
            <VisitViewerHeader>
                <a
                    href={`#edit-${latest}`}
                    className={buttonVariants({ variant: 'outline' })}
                >
                    Edit
                </a>
                <Button variant="outline" onClick={() => window.print()}>
                    Print
                </Button>
            </VisitViewerHeader>
            <VisitViewerFlags />
            <VisitViewerForms />
            <VisitViewerBooked />
            <VisitViewerEmpty />
        </VisitViewer>
    )
}

export default ReadVisit
