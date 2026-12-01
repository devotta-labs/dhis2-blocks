import {
    createVisitFormClient,
    type DataEngineLike,
} from '@/components/visit-form'
import { useDataEngine } from '@dhis2/app-runtime'
import { useMemo } from 'react'

/** The visit form's reads of a person and the clinic's programmes, on the app's engine, as the visit form makes its own. */
export function useVisitClient() {
    const engine = useDataEngine()
    return useMemo(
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
}
