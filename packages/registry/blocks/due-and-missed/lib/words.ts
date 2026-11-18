import i18n from '@dhis2/d2-i18n'
import type { Lateness } from '@/components/visit-schedule'

/** "6 days late": one string for 1 and one for the rest of each unit, all extractable. */
export const lateText = ({
    count,
    unit,
}: NonNullable<Lateness['late']>): string => {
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
