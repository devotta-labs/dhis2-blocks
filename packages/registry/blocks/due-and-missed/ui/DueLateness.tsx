import type { Dhis2Calendar } from '@/components/dhis2-value-display'
import { todayIso } from '@/components/dhis2-value-types'
import { lateness } from '@/components/visit-schedule'
import { lateText } from '../lib/words'

/** "5 months late" for a booking that is past, else nothing. */
export const DueLateness = ({
    scheduledAt,
    calendar,
    today = todayIso(),
}: {
    scheduledAt: string
    calendar: Dhis2Calendar
    today?: string
}) => {
    const { late } = lateness(scheduledAt, 0, today, calendar)
    return late ? <span>{lateText(late)}</span> : null
}
