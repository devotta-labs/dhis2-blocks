import { useDataEngine } from '@dhis2/app-runtime'
import { useQuery } from '@tanstack/react-query'
import { useMemo } from 'react'
import {
    DueAndMissed,
    DueAndMissedAction,
    DueAndMissedEmpty,
    DueAndMissedHeading,
    DueAndMissedList,
    DueAndMissedNotice,
    useDueItem,
} from '@/components/due-and-missed'
import {
    createVisitFormClient,
    type DataEngineLike,
    personRecordQueryOptions,
} from '@/components/visit-form'
import type { VisitSchedule } from '@/components/visit-schedule'

/**
 * What is due and missed for a woman in the WHO RMNCH Tracker of the DHIS2 Sierra Leone demo database, read from her
 * record, as a chart shows it, with a link to start each. The schedule names two antenatal care stages and says how
 * late each may be before it counts as missed. Replace the ids with ones from your own instance.
 */
const RMNCH = 'WSGAb5XwJ3Y'

const schedule: VisitSchedule = {
    programs: [
        {
            kind: 'onRequest',
            programId: RMNCH,
            step: {
                programStageId: 'WZbXY0S00lP',
                label: 'First antenatal care visit',
                reason: '',
                lateAfterDays: 14,
            },
        },
        {
            kind: 'onRequest',
            programId: RMNCH,
            step: {
                programStageId: 'edqlbukwRfQ',
                label: 'Second antenatal care visit',
                reason: '',
                lateAfterDays: 14,
            },
        },
    ],
}

const StartAction = () => {
    const { eventId } = useDueItem()
    return (
        <DueAndMissedAction href={`#start-${eventId}`}>
            Start
        </DueAndMissedAction>
    )
}

const ChartDue = () => {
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
    const { data: person } = useQuery(
        personRecordQueryOptions(client, 'Y8aEiTpHSSQ')
    )
    if (person === undefined) {
        return <p role="status">Reading her record</p>
    }
    return (
        <DueAndMissed record={person} schedule={schedule}>
            <DueAndMissedHeading />
            <DueAndMissedNotice />
            <DueAndMissedList action={<StartAction />} />
            <DueAndMissedEmpty />
        </DueAndMissed>
    )
}

export default ChartDue
