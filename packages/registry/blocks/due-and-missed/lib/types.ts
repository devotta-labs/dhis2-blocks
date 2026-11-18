import type { ReactNode } from 'react'
import type { Dhis2Calendar } from '@/components/dhis2-value-display'
import type { VisitSchedule } from '@/components/visit-schedule'
import type { DueAndMissedClient } from '../api/client'

/** The few event fields the block reads, so a person's record from `visit-form` fits without importing it. */
export interface DueEventLike {
    event: string
    program: string
    programStage: string
    enrollment: string
    orgUnit: string
    status: string
    occurredAt?: string
    scheduledAt?: string
}

export interface DueAndMissedProps {
    /** Her record; `visit-form`'s `PersonRecord` fits. */
    record: {
        events: readonly DueEventLike[]
        enrollments: readonly {
            enrollment: string
            program: string
            status: string
        }[]
        /** Programmes whose events could not be read. */
        unavailable?: readonly string[]
    }
    schedule?: VisitSchedule
    /** The day lateness counts to, `YYYY-MM-DD`. Default: the device's day. */
    today?: string
    /** Only bookings due on or before this day. */
    dueBy?: string
    /** Only bookings at this clinic. */
    orgUnitId?: string
    /** Bookings not to list, such as ones a form on the page is filling. */
    exclude?: readonly string[]
    /** The system calendar. Default: read from `system/info`. */
    calendar?: Dhis2Calendar
    /** Default 2. */
    headingLevel?: 2 | 3 | 4
    client?: DueAndMissedClient
    children?: ReactNode
    className?: string
}

export interface DueItem {
    eventId: string
    programId: string
    programStageId: string
    enrollmentId: string
    scheduledAt: string
    label: string
    programName?: string
    state: 'upcoming' | 'today' | 'late' | 'missed'
    late?: { count: number; unit: 'day' | 'week' | 'month' | 'year' }
}
