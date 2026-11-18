import { createContext, useContext } from 'react'
import type { VisitSchedule } from '@/components/visit-schedule'

export interface NextVisitsContextValue {
    schedule: VisitSchedule
    headingLevel: 2 | 3 | 4
    /** The heading placed, which the section is named by; unset without one. */
    setHeadingId: (id: string | undefined) => void
}

export const NextVisitsContext = createContext<NextVisitsContextValue | null>(
    null
)

export const useNextVisitsContext = (): NextVisitsContextValue => {
    const value = useContext(NextVisitsContext)
    if (value === null) {
        throw new Error('Place this inside <NextVisits>.')
    }
    return value
}
