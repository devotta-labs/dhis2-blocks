import { lazy } from 'react'
import chartDueSource from './due-and-missed/ChartDue.tsx?raw'
import visitDueSource from './due-and-missed/VisitDue.tsx?raw'
import visitNextSource from './next-visits/VisitNext.tsx?raw'
import type { ExampleDefinition } from './registry'

/** The Due and missed and Next visits pages' examples. */
export const dueAndNextExamples = [
    {
        slug: 'due-and-missed/chart-due',
        title: 'What is due on her chart',
        live: true,
        Component: lazy(() => import('./due-and-missed/ChartDue')),
        source: chartDueSource,
        minHeight: 240,
    },
    {
        slug: 'due-and-missed/visit-due',
        title: 'What is due among a visit’s forms',
        live: true,
        Component: lazy(() => import('./due-and-missed/VisitDue')),
        source: visitDueSource,
        minHeight: 720,
    },
    {
        slug: 'next-visits/visit-next',
        title: 'Booking each programme’s next visit',
        live: true,
        Component: lazy(() => import('./next-visits/VisitNext')),
        source: visitNextSource,
        minHeight: 900,
    },
] as const satisfies readonly ExampleDefinition[]
