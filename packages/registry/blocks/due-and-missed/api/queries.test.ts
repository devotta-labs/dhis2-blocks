import { openDhis2TestServer } from '../../../test/dhis2-server.test-utils'
import type { DueProgramNames } from './schemas'
import { createDueAndMissedClient } from './client'
import type { DataEngineLike } from './client'
import { dueCalendarQueryOptions, dueProgramsQueryOptions } from './queries'

// SAFETY: the options are called outside React Query, which only reads `signal` from the context.
const run = <T>(options: { queryFn?: unknown }) =>
    (options.queryFn as (c: { signal: AbortSignal }) => Promise<T>)({
        signal: new AbortController().signal,
    })

const serveDueApi = async (resource: string, answer: Response) => {
    const requests: URL[] = []
    const { engine } = await openDhis2TestServer((url) => {
        if (url.pathname.replace(/^\/api\/(\d+\/)?/, '') !== resource) {
            return undefined
        }
        requests.push(url)
        return answer
    })
    return {
        client: createDueAndMissedClient({
            query: (query, options) =>
                // SAFETY: the block's query is app-runtime's data-query shape, and the client validates every response with its schema.
                engine.query(
                    query as Parameters<typeof engine.query>[0],
                    options
                ) as ReturnType<DataEngineLike['query']>,
        }),
        requests,
    }
}

describe('dueProgramsQueryOptions', () => {
    it('asks for the programmes by id with their stage names', async () => {
        const { client, requests } = await serveDueApi(
            'programs',
            Response.json({
                programs: [
                    {
                        id: 'p1',
                        displayName: 'ANC',
                        programStages: [{ id: 's1', displayName: 'Visit' }],
                    },
                ],
            })
        )
        const options = dueProgramsQueryOptions(client, ['p2', 'p1'])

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
        expect(requests).toHaveLength(1)
        expect(Object.fromEntries(requests[0]?.searchParams ?? [])).toEqual({
            filter: 'id:in:[p1,p2]',
            fields: 'id,displayName,programStages[id,displayName]',
            paging: 'false',
        })
    })
})

describe('dueCalendarQueryOptions', () => {
    it('the calendar comes from system/info', async () => {
        const { client, requests } = await serveDueApi(
            'system/info',
            Response.json({ calendar: 'ethiopian' })
        )

        const calendar = await run(dueCalendarQueryOptions(client))

        expect(calendar).toBe('ethiopian')
        expect(requests).toHaveLength(1)
        expect(Object.fromEntries(requests[0]?.searchParams ?? [])).toEqual({
            fields: 'calendar',
        })
    })
})
