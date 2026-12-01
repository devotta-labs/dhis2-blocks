import {
    addToCalendarDate,
    convertFromIso8601,
    convertToIso8601,
    formatCalendarDate as formatLibraryDate,
    getNowInCalendar,
} from '@dhis2/multi-calendar-dates'
import { formatCalendarDate } from '@/components/dhis2-value-display'
import type { Dhis2Calendar } from '@/components/dhis2-value-display'
import type { DateFormat, ValueSettings } from './types'

interface DateParts {
    year: number
    month: number
    day: number
}

/** The date format from `systemInfo.dateFormat`; anything but day first is year first. */
export const parseDateFormat: (systemInfoDateFormat: string) => DateFormat = (
    systemInfoDateFormat
) =>
    systemInfoDateFormat.toLowerCase() === 'dd-mm-yyyy'
        ? 'DD-MM-YYYY'
        : 'YYYY-MM-DD'

const pad = (value: number, length = 2) =>
    value.toString().padStart(length, '0')

const yearFirst = ({ year, month, day }: DateParts) =>
    `${pad(year, 4)}-${pad(month)}-${pad(day)}`

const PATTERNS = {
    'YYYY-MM-DD': /^(?<year>\d{4})-(?<month>\d{2})-(?<day>\d{2})$/,
    'DD-MM-YYYY': /^(?<day>\d{2})-(?<month>\d{2})-(?<year>\d{4})$/,
} satisfies Record<DateFormat, RegExp>

const partsOf = (text: string, format: DateFormat) => {
    const groups = PATTERNS[format].exec(text)?.groups
    return groups
        ? {
              year: Number(groups.year),
              month: Number(groups.month),
              day: Number(groups.day),
          }
        : undefined
}

/** Whether the text is a real ISO `yyyy-mm-dd` date. */
export const isIsoDate = (text: string) => {
    const parts = partsOf(text, 'YYYY-MM-DD')
    if (parts === undefined) {
        return false
    }
    const date = new Date(Date.UTC(parts.year, parts.month - 1, parts.day))
    return (
        date.getUTCFullYear() === parts.year &&
        date.getUTCMonth() === parts.month - 1 &&
        date.getUTCDate() === parts.day
    )
}

const localToIso = (parts: DateParts, calendar: Dhis2Calendar) => {
    if (calendar === 'gregorian' || calendar === 'iso8601') {
        return yearFirst(parts)
    }
    // SAFETY: the library maps DHIS2's calendar names itself; its types list only the names it maps them to.
    const library = calendar as Parameters<typeof convertToIso8601>[1]
    return yearFirst(convertToIso8601(yearFirst(parts), library))
}

const isoToLocal = (iso: string, calendar: Dhis2Calendar) =>
    calendar === 'gregorian' || calendar === 'iso8601'
        ? iso
        : formatCalendarDate(iso, calendar)

/**
 * A date typed on the system calendar in the system date format, as the ISO
 * `yyyy-mm-dd` DHIS2 stores. A date the calendar does not have, or that does
 * not convert back to itself, is `undefined`, so a wrong day is never stored.
 */
export const calendarDateToIso = (
    text: string,
    { calendar, dateFormat }: ValueSettings
) => {
    const parts = partsOf(text, dateFormat)
    if (parts === undefined) {
        return undefined
    }
    try {
        const iso = localToIso(parts, calendar)
        return isIsoDate(iso) && isoToLocal(iso, calendar) === yearFirst(parts)
            ? iso
            : undefined
    } catch {
        return undefined
    }
}

/** A stored ISO day as typed on the system calendar; anything else comes back unchanged. */
export const isoToCalendarDate = (
    iso: string,
    { calendar, dateFormat }: ValueSettings
) => {
    if (!isIsoDate(iso)) {
        return iso
    }
    const parts = partsOf(isoToLocal(iso, calendar), 'YYYY-MM-DD')
    if (parts === undefined) {
        return iso
    }
    return dateFormat === 'DD-MM-YYYY'
        ? `${pad(parts.day)}-${pad(parts.month)}-${pad(parts.year, 4)}`
        : yearFirst(parts)
}

type LibraryCalendar = Parameters<typeof convertFromIso8601>[1]

/** An ISO day plus years, then months, then days, counted on `calendar` (the server's). */
export const addToIsoDay = (
    isoDay: string,
    duration: { years?: number; months?: number; days?: number },
    calendar: Dhis2Calendar = 'gregorian'
) => {
    if (Object.values(duration).every((amount) => !amount)) {
        return isoDay
    }
    // SAFETY: the library maps DHIS2's calendar names itself; its types list only the names it maps them to.
    const library = calendar as LibraryCalendar
    return formatLibraryDate(
        convertToIso8601(
            formatLibraryDate(
                addToCalendarDate(
                    convertFromIso8601(isoDay, library),
                    duration,
                    library
                )
            ),
            library
        )
    )
}

/** The device's day as ISO `YYYY-MM-DD`. */
export const todayIso = () => formatLibraryDate(getNowInCalendar('gregory'))

/** An ISO day plus whole days, counted on `calendar` (the server's). */
export const addDaysIso = (
    isoDay: string,
    days: number,
    calendar: Dhis2Calendar = 'gregorian'
) => addToIsoDay(isoDay, { days }, calendar)

/** An ISO day plus whole months (back when negative); a day the month lacks becomes its last day. */
export const addMonthsIso = (isoDay: string, months: number) =>
    addToIsoDay(isoDay, { months })
