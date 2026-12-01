import { lazy } from 'react'
import type { ExampleDefinition } from './registry'
import readVisitSource from './visit-viewer/ReadVisit.tsx?raw'
import visitHistorySource from './visit-viewer/VisitHistory.tsx?raw'

/** The Visit viewer page's examples. */
export const visitViewerExamples = [
    {
        slug: 'visit-viewer/read-visit',
        title: 'Her latest visit, read',
        live: true,
        Component: lazy(() => import('./visit-viewer/ReadVisit')),
        source: readVisitSource,
        minHeight: 720,
    },
    {
        slug: 'visit-viewer/visit-history',
        title: 'Her last visits, the latest open',
        live: true,
        Component: lazy(() => import('./visit-viewer/VisitHistory')),
        source: visitHistorySource,
        minHeight: 720,
    },
] as const satisfies readonly ExampleDefinition[]
