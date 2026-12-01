import i18n from '@dhis2/d2-i18n'
import type { Dhis2Calendar } from '@/components/dhis2-value-display'
import { lateness } from '@/components/visit-schedule'
import type { Lateness } from '@/components/visit-schedule'

const lateText = ({ count, unit }: NonNullable<Lateness['late']>) => {
    const one = count === 1
    switch (unit) {
        case 'day':
            return one
                ? i18n.t('{{count}} day late', { count })
                : i18n.t('{{count}} days late', { count })
        case 'week':
            return one
                ? i18n.t('{{count}} week late', { count })
                : i18n.t('{{count}} weeks late', { count })
        case 'month':
            return one
                ? i18n.t('{{count}} month late', { count })
                : i18n.t('{{count}} months late', { count })
        case 'year':
            return one
                ? i18n.t('{{count}} year late', { count })
                : i18n.t('{{count}} years late', { count })
    }
}

/** "5 months late" for a booking that is past on `today`, else nothing. */
export const BookingLateness = ({
    scheduledAt,
    calendar,
    today,
}: {
    scheduledAt: string
    calendar: Dhis2Calendar
    today: string
}) => {
    const { late } = lateness(scheduledAt, 0, today, calendar)
    return late ? <span>{lateText(late)}</span> : null
}
