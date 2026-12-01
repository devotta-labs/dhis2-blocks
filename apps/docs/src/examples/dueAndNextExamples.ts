import { lazy } from 'react'
import visitNextSource from './next-visits/VisitNext.tsx?raw'
import type { ExampleDefinition } from './registry'

/** The Next visits page's examples. */
export const dueAndNextExamples = [
    {
        slug: 'next-visits/visit-next',
        title: 'Booking each programme’s next visit',
        live: true,
        Component: lazy(() => import('./next-visits/VisitNext')),
        source: visitNextSource,
        minHeight: 900,
    },
] as const satisfies readonly ExampleDefinition[]
