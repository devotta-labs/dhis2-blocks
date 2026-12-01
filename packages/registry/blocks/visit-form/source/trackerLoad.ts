import { useDataEngine } from '@dhis2/app-runtime'
import i18n from '@dhis2/d2-i18n'
import { useQuery } from '@tanstack/react-query'
import { useMemo, useState } from 'react'
import type { ValueSettings } from '@/components/dhis2-value-types'
import { createVisitFormClient } from '../api/client'
import type { DataEngineLike, VisitFormClient } from '../api/client'
import {
    personRecordQueryOptions,
    visitProgramsQueryOptions,
    visitSettingsQueryOptions,
} from '../api/queries'
import type { PersonRecord, VisitProgram } from '../api/types'
import { visitRecord } from '../lib/record'
import type { VisitLoad, VisitSubject } from './types'

/** What the tracker source loads: the settings, her programmes at the clinic and her record. */
export interface TrackerLoaded {
    settings: ValueSettings
    programs: readonly VisitProgram[]
    record: PersonRecord
}

/** The tracker source's `useLoad`: the settings, her programmes at the clinic and her record, read through `given` or app-runtime's engine. */
export const useTrackerLoad = (
    given: VisitFormClient | undefined,
    { trackedEntityId, orgUnitId }: VisitSubject
): VisitLoad<TrackerLoaded> => {
    const engine = useDataEngine()
    const client = useMemo(
        () =>
            given ??
            createVisitFormClient({
                query: (query, queryOptions) =>
                    // SAFETY: the visit form's query is app-runtime's data-query shape, and the client validates every response with its schema.
                    engine.query(
                        query as Parameters<typeof engine.query>[0],
                        queryOptions
                    ) as ReturnType<DataEngineLike['query']>,
            }),
        [given, engine]
    )
    const settings = useQuery(visitSettingsQueryOptions(client))
    const programs = useQuery(visitProgramsQueryOptions(client, orgUnitId))
    const record = useQuery(personRecordQueryOptions(client, trackedEntityId))
    // Only programmes of her tracked entity type can hold her.
    const hers = useMemo(
        () =>
            programs.data?.filter(
                ({ trackedEntityType }) =>
                    trackedEntityType === record.data?.trackedEntityType
            ),
        [programs.data, record.data?.trackedEntityType]
    )
    // The record the visit stands on, and the read it came from: a programme a later read misses keeps its events.
    const [held, setHeld] = useState<{
        read: PersonRecord
        record: PersonRecord
    }>()
    if (
        record.data !== undefined &&
        hers !== undefined &&
        record.data !== held?.read
    ) {
        const next = visitRecord(
            held?.record,
            record.data,
            hers.map(({ id }) => id)
        )
        if (next !== undefined) {
            setHeld({ read: record.data, record: next })
        }
    }
    const loaded = useMemo(
        () =>
            settings.data === undefined ||
            hers === undefined ||
            held === undefined
                ? undefined
                : {
                      settings: settings.data,
                      programs: hers,
                      record: held.record,
                  },
        [settings.data, hers, held]
    )
    // The visit's programmes the latest read could not read.
    const unread =
        record.data === undefined || hers === undefined
            ? []
            : hers.filter(({ id }) => record.data.unavailable.includes(id))
    const unreadNames = unread.map(({ name }) => name).join(', ')
    // Only a load that never brought data fails.
    const error = [settings, programs, record].find(
        ({ isLoadingError }) => isLoadingError
    )?.error
    if (error) {
        return { status: 'failed', message: error.message }
    }
    if (held === undefined && unread.length > 0) {
        return {
            status: 'failed',
            message: i18n.t('Her forms in {{programs}} could not be read.', {
                programs: unreadNames,
                interpolation: { escapeValue: false },
            }),
        }
    }
    if (loaded === undefined) {
        return { status: 'loading' }
    }
    return {
        status: 'ready',
        loaded,
        notice:
            unread.length > 0
                ? i18n.t(
                      'Her forms in {{programs}} could not be read again, so they may be out of date.',
                      {
                          programs: unreadNames,
                          interpolation: { escapeValue: false },
                      }
                  )
                : undefined,
    }
}
