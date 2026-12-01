import { FindPage } from '@/find/FindPage'
import { Column } from '@/frame/Column'
import { Frame } from '@/frame/Frame'
import { RouteProblem } from '@/frame/RouteProblem'
import { paths } from '@/paths'
import { PersonLayout } from '@/person/PersonLayout'
import { PersonPage } from '@/person/PersonPage'
import { RegisterPage } from '@/register/RegisterPage'
import { VisitPage } from '@/visit/VisitPage'
import { VisitRecordPage } from '@/visit/VisitRecordPage'
import type { RouteObject } from 'react-router-dom'

export const routes: RouteObject[] = [
    {
        element: <Frame />,
        errorElement: <RouteProblem />,
        children: [
            {
                path: paths.find,
                element: (
                    <Column>
                        <FindPage />
                    </Column>
                ),
            },
            {
                path: 'register',
                element: (
                    <Column>
                        <RegisterPage />
                    </Column>
                ),
            },
            {
                path: paths.person(':id'),
                element: <PersonLayout />,
                children: [
                    { index: true, element: <PersonPage /> },
                    { path: 'visit/:date', element: <VisitPage /> },
                    { path: 'visits/:date', element: <VisitRecordPage /> },
                ],
            },
            {
                path: '*',
                element: (
                    <Column>
                        <RouteProblem missing />
                    </Column>
                ),
            },
        ],
    },
]
