import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { render } from 'vitest-browser-react'
import type { VisitSchedule } from '@/components/visit-schedule'
import { createDueAndMissedClient } from '../api/client'
import type { DataEngineLike } from '../api/client'
import type { DueAndMissedProps, DueEventLike } from '../lib/types'
import { DueAndMissed } from '../ui/DueAndMissed'

type Reply = Awaited<ReturnType<DataEngineLike['query']>>[string]

export const TODAY = '2026-11-18'

export const NAMES = {
    programs: [
        {
            id: 'p1',
            displayName: 'ANC',
            programStages: [
                { id: 's4', displayName: 'Contact four' },
                { id: 's5', displayName: 'Contact five' },
                { id: 's6', displayName: 'Contact six' },
                { id: 's7', displayName: 'Contact seven' },
            ],
        },
        { id: 'p2', displayName: 'Pregnancy care', programStages: [] },
    ],
}

export const event = (
    id: string,
    programStage: string,
    scheduledAt: string,
    extra: Partial<DueEventLike> = {}
): DueEventLike => ({
    event: id,
    program: 'p1',
    programStage,
    enrollment: 'en1',
    orgUnit: 'ou1',
    status: 'SCHEDULE',
    scheduledAt,
    ...extra,
})

export const step = (
    programStageId: string,
    label: string,
    lateAfterDays = 0
) => ({
    kind: 'onRequest' as const,
    programId: 'p1',
    step: { programStageId, label, reason: '', lateAfterDays },
})

export const record = (
    ...events: DueEventLike[]
): DueAndMissedProps['record'] => ({
    events,
    enrollments: [{ enrollment: 'en1', program: 'p1', status: 'ACTIVE' }],
})

export const schedule = (
    ...programs: ReturnType<typeof step>[]
): VisitSchedule => ({ programs })

/** Renders the block with a fake engine; `respond` answers the programme names. */
export const renderDue = async (
    props: Omit<DueAndMissedProps, 'client'>,
    respond: () => Reply | Promise<Reply> = () => NAMES
) => {
    const client = createDueAndMissedClient({
        query: async () => ({ dueAndMissedResource: await respond() }),
    })
    return render(
        <QueryClientProvider
            client={
                new QueryClient({
                    defaultOptions: { queries: { retry: false } },
                })
            }
        >
            <DueAndMissed
                today={TODAY}
                calendar="gregorian"
                {...props}
                client={client}
            />
        </QueryClientProvider>
    )
}
