import { queryOptions } from '@tanstack/react-query'
import type { DueAndMissedClient } from './client'
import { CalendarResponseSchema, ProgramNamesResponseSchema } from './schemas'

export const dueProgramsQueryOptions = (
    client: DueAndMissedClient,
    programIds: readonly string[]
) => {
    const ids = [...programIds].sort()
    return queryOptions({
        queryKey: ['due-and-missed', 'programs', ...ids],
        queryFn: async ({ signal }) =>
            (
                await client.query(
                    {
                        resource: 'programs',
                        params: {
                            filter: `id:in:[${ids.join(',')}]`,
                            fields: 'id,displayName,programStages[id,displayName]',
                            paging: false,
                        },
                    },
                    ProgramNamesResponseSchema,
                    signal
                )
            ).unwrap(),
        staleTime: Infinity,
    })
}

export const dueCalendarQueryOptions = (client: DueAndMissedClient) =>
    queryOptions({
        queryKey: ['due-and-missed', 'calendar'],
        queryFn: async ({ signal }) =>
            (
                await client.query(
                    {
                        resource: 'system/info',
                        params: { fields: 'calendar' },
                    },
                    CalendarResponseSchema,
                    signal
                )
            ).unwrap(),
        staleTime: Infinity,
    })
