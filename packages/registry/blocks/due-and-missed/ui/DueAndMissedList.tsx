import i18n from '@dhis2/d2-i18n'
import type { ReactNode } from 'react'
import { Badge } from '@/components/dhis2/ui/badge'
import { Skeleton } from '@/components/dhis2/ui/skeleton'
import { formatCalendarDate } from '@/components/dhis2-value-display'
import type { DueItem } from '../lib/types'
import { lateText } from '../lib/words'
import { DueItemContext, useDueAndMissedContext } from './context'

const AS_IS = { escapeValue: false }

export const DUE_TONE = {
    late: 'bg-dhis2-warning-fill text-dhis2-warning-strong',
    missed: 'bg-dhis2-destructive-fill text-dhis2-destructive-strong',
} as const

const Status = ({ item }: { item: DueItem }) => {
    const { calendar } = useDueAndMissedContext()
    const date = formatCalendarDate(item.scheduledAt, calendar)
    const late = item.late ? lateText(item.late) : ''
    switch (item.state) {
        case 'today':
            return <span>{i18n.t('Due today')}</span>
        case 'late':
            return (
                <>
                    <span>
                        {i18n.t('Due {{date}}', { date, interpolation: AS_IS })}
                    </span>
                    <Badge className={DUE_TONE.late}>{late}</Badge>
                </>
            )
        case 'missed':
            return (
                <>
                    <Badge className={DUE_TONE.missed}>
                        {i18n.t('Missed')}
                    </Badge>
                    <span>
                        {i18n.t('due {{date}}, {{late}}', {
                            date,
                            late,
                            interpolation: AS_IS,
                        })}
                    </span>
                </>
            )
        case 'upcoming':
            return (
                <span>
                    {i18n.t('Due {{date}}', { date, interpolation: AS_IS })}
                </span>
            )
    }
}

/** One row per open booking: its label, state in words, programme name, then the `action` for it. */
export const DueAndMissedList = ({ action }: { action?: ReactNode }) => {
    const { items, status } = useDueAndMissedContext()
    if (items.length === 0) {
        return null
    }
    return (
        <ul className="m-0 flex list-none flex-col gap-2 p-0">
            {items.map((item) => (
                <li
                    key={item.eventId}
                    className="flex flex-wrap items-center gap-x-3 gap-y-1 text-sm"
                >
                    <strong className="font-semibold">{item.label}</strong>
                    <Status item={item} />
                    {item.programName === undefined ? (
                        status === 'pending' && (
                            <Skeleton className="inline-block h-4 w-24" />
                        )
                    ) : (
                        <span className="text-dhis2-muted-foreground">
                            {item.programName}
                        </span>
                    )}
                    {action !== undefined && (
                        <DueItemContext.Provider value={item}>
                            {action}
                        </DueItemContext.Provider>
                    )}
                </li>
            ))}
        </ul>
    )
}
