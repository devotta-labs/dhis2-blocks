import { lazy } from 'react'
import type { ExampleDefinition } from './registry'
import readVisitSource from './visit-viewer/ReadVisit.tsx?raw'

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
] as const satisfies readonly ExampleDefinition[]
