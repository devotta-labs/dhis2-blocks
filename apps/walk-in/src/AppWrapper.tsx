import './index.css'
import './locales'
import { OrgUnitProvider } from '@/components/org-unit-switcher'
import { routes } from '@/routes'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { createHashRouter, RouterProvider } from 'react-router-dom'

const queryClient = new QueryClient({
    defaultOptions: {
        queries: {
            refetchOnReconnect: true,
            refetchOnWindowFocus: false,
            retry: 2,
            staleTime: 20_000,
        },
        mutations: { retry: false },
    },
})

const router = createHashRouter(routes)

const AppWrapper = () => (
    <QueryClientProvider client={queryClient}>
        <OrgUnitProvider>
            <RouterProvider router={router} />
        </OrgUnitProvider>
    </QueryClientProvider>
)

export default AppWrapper
