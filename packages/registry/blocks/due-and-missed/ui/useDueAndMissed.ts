import { useDataEngine } from '@dhis2/app-runtime'
import { keepPreviousData, useQuery } from '@tanstack/react-query'
import { useMemo } from 'react'
import type { Dhis2Calendar } from '@/components/dhis2-value-display'
import { todayIso } from '@/components/dhis2-value-types'
import { createDueAndMissedClient } from '../api/client'
import type { DataEngineLike } from '../api/client'
import {
    dueCalendarQueryOptions,
    dueProgramsQueryOptions,
} from '../api/queries'
import { dueItems } from '../lib/items'
import type { DueAndMissedProps, DueItem } from '../lib/types'

export interface UseDueAndMissed {
    items: DueItem[]
    unavailable: { programId: string; programName?: string }[]
    status: 'pending' | 'success' | 'error'
    /** The system calendar the dates are in, `gregorian` until it is read. */
    calendar: Dhis2Calendar
}

/** Her open bookings with programme names once read; the list is there in every status. */
export const useDueAndMissed = ({
    record,
    schedule,
    today,
    dueBy,
    orgUnitId,
    exclude,
    calendar,
    client: given,
}: Omit<
    DueAndMissedProps,
    'children' | 'className' | 'headingLevel'
>): UseDueAndMissed => {
    const engine = useDataEngine()
    const client = useMemo(
        () =>
            given ??
            createDueAndMissedClient({
                query: (query, options) =>
                    // SAFETY: the block's query is app-runtime's data-query shape, and the client validates every response with its schema.
                    engine.query(
                        query as Parameters<typeof engine.query>[0],
                        options
                    ) as ReturnType<DataEngineLike['query']>,
            }),
        [given, engine]
    )
    const read = useQuery({
        ...dueCalendarQueryOptions(client),
        enabled: calendar === undefined,
    })
    const day = calendar ?? read.data ?? 'gregorian'
    const day0 = today ?? todayIso()
    const unavailableIds = record.unavailable ?? []
    // Names for the programmes of her open bookings, found with the names unread, and for those unavailable.
    const open = dueItems({
        record,
        schedule,
        today: day0,
        calendar: day,
        dueBy,
        orgUnitId,
        exclude,
    })
    const programIds = [
        ...new Set([...open.map((i) => i.programId), ...unavailableIds]),
    ]
    const names = useQuery({
        ...dueProgramsQueryOptions(client, programIds),
        enabled: programIds.length > 0,
        // Lookups are by id, so names of programmes no longer listed are harmless; they keep the list named while the ids change.
        placeholderData: keepPreviousData,
    })
    const items = names.data
        ? dueItems({
              record,
              schedule,
              today: day0,
              calendar: day,
              dueBy,
              orgUnitId,
              exclude,
              names: names.data,
          })
        : open
    const failed = names.isError || (calendar === undefined && read.isError)
    const loading =
        (programIds.length > 0 && names.isPending) ||
        (calendar === undefined && read.isPending)
    let status: UseDueAndMissed['status'] = 'success'
    if (failed) {
        status = 'error'
    } else if (loading) {
        status = 'pending'
    }
    return {
        items,
        unavailable: unavailableIds.map((programId) => {
            const programName = names.data?.get(programId)?.name
            return { programId, ...(programName && { programName }) }
        }),
        status,
        calendar: day,
    }
}
