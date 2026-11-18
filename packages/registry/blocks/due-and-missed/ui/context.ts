import { createContext, useContext } from 'react'
import type { Dhis2Calendar } from '@/components/dhis2-value-display'
import type { DueItem } from '../lib/types'
import type { UseDueAndMissed } from './useDueAndMissed'

export interface DueAndMissedContextValue extends UseDueAndMissed {
    calendar: Dhis2Calendar
    headingLevel: 2 | 3 | 4
    /** The heading placed, which the section is named by; unset without one. */
    setHeadingId: (id: string | undefined) => void
}

export const DueAndMissedContext =
    createContext<DueAndMissedContextValue | null>(null)

export const useDueAndMissedContext = (): DueAndMissedContextValue => {
    const value = useContext(DueAndMissedContext)
    if (value === null) {
        throw new Error('Place this inside <DueAndMissed>.')
    }
    return value
}

export const DueItemContext = createContext<DueItem | null>(null)

/** The item of the list row an action is placed in. */
export const useDueItem = (): DueItem => {
    const item = useContext(DueItemContext)
    if (item === null) {
        throw new Error('useDueItem is used inside the list action.')
    }
    return item
}
