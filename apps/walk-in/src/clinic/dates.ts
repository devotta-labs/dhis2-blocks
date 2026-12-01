import { formatCalendarDate } from '@/components/dhis2-value-display'
import { todayIso } from '@/components/dhis2-value-types'
import { ageOf, formatAge } from '@/components/tracked-entity-header/format/age'
import i18n from '@dhis2/d2-i18n'
import { useCallback } from 'react'
import { useValueSettings } from './useValueSettings'

/** A `YYYY-MM-DD` day as the server's calendar writes it. */
export function useFormatDate() {
    const { calendar } = useValueSettings()
    return useCallback(
        (day: string) => formatCalendarDate(day, calendar),
        [calendar]
    )
}

/** A day as the clinic says it: Today, else the date. */
export function useFormatDay() {
    const formatDate = useFormatDate()
    return useCallback(
        (day: string) =>
            day === todayIso() ? i18n.t('Today') : formatDate(day),
        [formatDate]
    )
}

/** The age from a date of birth, as the banner says it; empty when there is none. */
export function useFormatAge() {
    const { calendar } = useValueSettings()
    return useCallback(
        (birth: string | undefined) => {
            const age =
                birth === undefined
                    ? undefined
                    : ageOf(birth, todayIso(), calendar)
            return age === undefined ? '' : formatAge(age)
        },
        [calendar]
    )
}
