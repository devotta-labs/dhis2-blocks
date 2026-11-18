import type { DueProgramNames } from './schemas'
import { createDueAndMissedClient, type DataEngineLike } from './client'
import { dueCalendarQueryOptions, dueProgramsQueryOptions } from './queries'

// SAFETY: the options are called outside React Query, which only reads `signal` from the context.
const run = <T>(options: { queryFn?: unknown }) =>
    (options.queryFn as (c: { signal: AbortSignal }) => Promise<T>)({
        signal: new AbortController().signal,
    })

describe('dueProgramsQueryOptions', () => {
    it('asks for the programmes by id with their stage names', async () => {
        const query = vi.fn<DataEngineLike['query']>().mockResolvedValue({
            dueAndMissedResource: {
                programs: [
                    {
                        id: 'p1',
                        displayName: 'ANC',
                        programStages: [{ id: 's1', displayName: 'Visit' }],
                    },
                ],
            },
        })
        const options = dueProgramsQueryOptions(
            createDueAndMissedClient({ query }),
            ['p2', 'p1']
        )

        const names = await run<ReadonlyMap<string, DueProgramNames>>(options)

        expect(options.queryKey).toEqual([
            'due-and-missed',
            'programs',
            'p1',
            'p2',
        ])
        expect(names.get('p1')).toEqual({
            name: 'ANC',
            stages: new Map([['s1', 'Visit']]),
        })
        const [request] = Object.values(query.mock.calls[0]?.[0] ?? {})
        expect(request).toEqual({
            resource: 'programs',
            params: {
                filter: 'id:in:[p1,p2]',
                fields: 'id,displayName,programStages[id,displayName]',
                paging: false,
            },
        })
    })
})

describe('dueCalendarQueryOptions', () => {
    it('the calendar comes from system/info', async () => {
        const query = vi.fn<DataEngineLike['query']>().mockResolvedValue({
            dueAndMissedResource: { calendar: 'ethiopian' },
        })

        const calendar = await run(
            dueCalendarQueryOptions(createDueAndMissedClient({ query }))
        )

        expect(calendar).toBe('ethiopian')
        const [request] = Object.values(query.mock.calls[0]?.[0] ?? {})
        expect(request).toEqual({
            resource: 'system/info',
            params: { fields: 'calendar' },
        })
    })
})
