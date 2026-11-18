import { lazy } from 'react'
import chartDueSource from './due-and-missed/ChartDue.tsx?raw'
import visitDueSource from './due-and-missed/VisitDue.tsx?raw'
import type { ExampleDefinition } from './registry'

/** The Due and missed page's examples. */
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
] as const satisfies readonly ExampleDefinition[]
