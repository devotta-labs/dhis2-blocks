import { FindPage } from '@/find/FindPage'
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
            { path: paths.find, element: <FindPage /> },
            { path: 'register', element: <RegisterPage /> },
            {
                path: paths.person(':id'),
                element: <PersonLayout />,
                children: [
                    { index: true, element: <PersonPage /> },
                    { path: 'visit/:date', element: <VisitPage /> },
                    { path: 'visits/:date', element: <VisitRecordPage /> },
                ],
            },
            { path: '*', element: <RouteProblem missing /> },
        ],
    },
]
