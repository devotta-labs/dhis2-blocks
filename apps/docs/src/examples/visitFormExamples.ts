import { lazy } from 'react'
import type { ExampleDefinition } from './registry'
import recordVisitSource from './visit-form/RecordVisit.tsx?raw'
import visitWithOutlineSource from './visit-form/VisitWithOutline.tsx?raw'

/** The Visit form page's examples. */
export const visitFormExamples = [
    {
        slug: 'visit-form/record-visit',
        title: "Record today's visit",
        live: true,
        Component: lazy(() => import('./visit-form/RecordVisit')),
        source: recordVisitSource,
        minHeight: 720,
    },
    {
        slug: 'visit-form/visit-with-outline',
        title: 'A visit with its outline and next visit',
        live: true,
        Component: lazy(() => import('./visit-form/VisitWithOutline')),
        source: visitWithOutlineSource,
        minHeight: 720,
    },
] as const satisfies readonly ExampleDefinition[]
