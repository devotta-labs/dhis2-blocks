import { useDataEngine } from '@dhis2/app-runtime'
import { useQuery } from '@tanstack/react-query'
import { useMemo } from 'react'
import { storedDay } from '@/components/dhis2-value-display'
import {
    createVisitFormClient,
    type DataEngineLike,
    personRecordQueryOptions,
} from '@/components/visit-form'
import { VisitViewer } from '@/components/visit-viewer'

const PERSON = 'Y8aEiTpHSSQ'
const CLINIC = 'm7fBMpmVpSM'

/**
 * The last three visits of a woman in the WHO RMNCH Tracker of the DHIS2 Sierra Leone demo database, at her clinic,
 * latest first: the latest open, the others closed to a line each. Replace the ids with ones from your own instance.
 */
export const VisitHistory = () => {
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
    const days = [
        ...new Set(
            person.events
                .filter(
                    ({ orgUnit, status }) =>
                        orgUnit === CLINIC && status !== 'SCHEDULE'
                )
                .flatMap(({ occurredAt }) => storedDay(occurredAt ?? '') ?? [])
        ),
    ]
        .sort()
        .reverse()
        .slice(0, 3)
    if (days.length === 0) {
        return <p>No visit of hers is stored at this clinic.</p>
    }
    return (
        <ul className="m-0 flex list-none flex-col gap-3 p-0">
            {days.map((day, index) => (
                <li
                    key={day}
                    className="rounded-dhis2-md border border-dhis2-border p-4"
                >
                    <VisitViewer
                        trackedEntityId={PERSON}
                        orgUnitId={CLINIC}
                        date={day}
                        client={client}
                        collapsible
                        defaultOpen={index === 0}
                    />
                </li>
            ))}
        </ul>
    )
}

export default VisitHistory
