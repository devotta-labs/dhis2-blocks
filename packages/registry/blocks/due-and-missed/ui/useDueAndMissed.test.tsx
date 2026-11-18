import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import type { ReactNode } from 'react'
import { renderHook } from 'vitest-browser-react'
import type { VisitSchedule } from '@/components/visit-schedule'
import { createDueAndMissedClient, type DataEngineLike } from '../api/client'
import type { DueAndMissedProps } from '../lib/types'
import { useDueAndMissed } from './useDueAndMissed'

type Reply = Awaited<ReturnType<DataEngineLike['query']>>[string]

const NAMES = {
    programs: [
        {
            id: 'p1',
            displayName: 'ANC',
            programStages: [{ id: 's1', displayName: 'Stage one' }],
        },
        { id: 'p9', displayName: 'Immunisation', programStages: [] },
    ],
}

const RECORD: DueAndMissedProps['record'] = {
    events: [
        {
            event: 'e1',
            program: 'p1',
            programStage: 's1',
            enrollment: 'en1',
            orgUnit: 'ou1',
            status: 'SCHEDULE',
            scheduledAt: '2026-11-12',
        },
    ],
    enrollments: [{ enrollment: 'en1', program: 'p1', status: 'ACTIVE' }],
}

const SCHEDULE: VisitSchedule = {
    programs: [
        {
            kind: 'onRequest',
            programId: 'p1',
            step: { programStageId: 's1', label: 'Check-up', reason: '' },
        },
    ],
}

const serve = (
    respond: (resource: string) => Reply | Promise<Reply> = (resource) =>
        resource === 'programs' ? NAMES : { calendar: 'gregorian' }
) => {
    const query = vi.fn<DataEngineLike['query']>(async (q) => {
        const [request] = Object.values(q)
        return { dueAndMissedResource: await respond(request?.resource ?? '') }
    })
    const client = createDueAndMissedClient({ query })
    const wrapper = ({ children }: { children: ReactNode }) => (
        <QueryClientProvider
            client={
                new QueryClient({
                    defaultOptions: { queries: { retry: false } },
                })
            }
        >
            {children}
        </QueryClientProvider>
    )
    const resources = () =>
        query.mock.calls.map(([q]) => Object.values(q)[0]?.resource)
    return { client, wrapper, resources }
}

const props = (
    client: ReturnType<typeof serve>['client'],
    extra: Partial<DueAndMissedProps> = {}
): DueAndMissedProps => ({
    record: RECORD,
    today: '2026-11-18',
    calendar: 'gregorian',
    client,
    ...extra,
})

describe('useDueAndMissed', () => {
    it('items come with programme names once read', async () => {
        const { client, wrapper } = serve()
        const { result } = await renderHook(
            () => useDueAndMissed(props(client)),
            {
                wrapper,
            }
        )
        await expect.poll(() => result.current.status).toBe('success')
        expect(result.current.items).toMatchObject([
            { eventId: 'e1', programName: 'ANC', label: 'Stage one' },
        ])
    })

    it('while names load, items are listed without them', async () => {
        const { client, wrapper } = serve(() => new Promise<Reply>(() => {}))
        const { result } = await renderHook(
            () => useDueAndMissed(props(client, { schedule: SCHEDULE })),
            { wrapper }
        )
        expect(result.current.status).toBe('pending')
        expect(result.current.items).toMatchObject([
            { eventId: 'e1', label: 'Check-up' },
        ])
        expect(result.current.items[0]?.programName).toBeUndefined()
    })

    it('when names cannot be read, items are still listed', async () => {
        const { client, wrapper } = serve(() => {
            throw new Error('nope')
        })
        const { result } = await renderHook(
            () => useDueAndMissed(props(client)),
            {
                wrapper,
            }
        )
        await expect.poll(() => result.current.status).toBe('error')
        expect(result.current.items).toMatchObject([
            { eventId: 'e1', label: 'A booked form' },
        ])
        expect(result.current.items[0]?.programName).toBeUndefined()
    })

    it('without calendar it reads system/info, with calendar it does not', async () => {
        const without = serve()
        const a = await renderHook(
            () =>
                useDueAndMissed(props(without.client, { calendar: undefined })),
            { wrapper: without.wrapper }
        )
        await expect.poll(() => a.result.current.status).toBe('success')
        expect(without.resources()).toContain('system/info')

        const given = serve()
        const b = await renderHook(() => useDueAndMissed(props(given.client)), {
            wrapper: given.wrapper,
        })
        await expect.poll(() => b.result.current.status).toBe('success')
        expect(given.resources()).not.toContain('system/info')
    })

    it("unavailable lists the record's unavailable programmes with their names", async () => {
        const { client, wrapper, resources } = serve()
        const { result } = await renderHook(
            () =>
                useDueAndMissed(
                    props(client, {
                        record: { ...RECORD, unavailable: ['p9'] },
                    })
                ),
            { wrapper }
        )
        await expect.poll(() => result.current.status).toBe('success')
        expect(result.current.unavailable).toEqual([
            { programId: 'p9', programName: 'Immunisation' },
        ])
        expect(resources().filter((r) => r === 'programs')).toHaveLength(1)
    })

    it('asks for no names when nothing is due or unavailable', async () => {
        const { client, wrapper, resources } = serve()
        const { result } = await renderHook(
            () =>
                useDueAndMissed(
                    props(client, { record: { events: [], enrollments: [] } })
                ),
            { wrapper }
        )
        expect(result.current.status).toBe('success')
        expect(resources()).toEqual([])
    })

    it('keeps programme names when an exclusion changes the programmes asked for', async () => {
        const { client, wrapper } = serve()
        const two: DueAndMissedProps['record'] = {
            events: [
                ...RECORD.events,
                {
                    event: 'e2',
                    program: 'p9',
                    programStage: 's9',
                    enrollment: 'en9',
                    orgUnit: 'ou1',
                    status: 'SCHEDULE',
                    scheduledAt: '2026-11-13',
                },
            ],
            enrollments: [
                ...RECORD.enrollments,
                { enrollment: 'en9', program: 'p9', status: 'ACTIVE' },
            ],
        }
        const excluded: string[] = []
        const { result, rerender } = await renderHook(
            (exclude?: string[]) =>
                useDueAndMissed(props(client, { record: two, exclude })),
            { wrapper, initialProps: excluded }
        )
        await expect.poll(() => result.current.status).toBe('success')
        await rerender(['e2'])
        expect(result.current.status).toBe('success')
        expect(result.current.items).toMatchObject([
            { eventId: 'e1', programName: 'ANC' },
        ])
    })
})
