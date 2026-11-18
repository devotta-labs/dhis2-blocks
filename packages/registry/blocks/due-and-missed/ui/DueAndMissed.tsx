import { useState } from 'react'
import { cn } from '@/components/dhis2/ui/cn'
import type { DueAndMissedProps } from '../lib/types'
import { DueAndMissedContext } from './context'
import { DueAndMissedEmpty } from './DueAndMissedEmpty'
import { DueAndMissedHeading } from './DueAndMissedHeading'
import { DueAndMissedList } from './DueAndMissedList'
import { DueAndMissedNotice } from './DueAndMissedNotice'
import { useDueAndMissed } from './useDueAndMissed'

/** What is due and missed, as a `section` named by its heading. Without children: heading, notice, list, empty. */
export const DueAndMissed = ({
    headingLevel = 2,
    children,
    className,
    ...props
}: DueAndMissedProps) => {
    const due = useDueAndMissed(props)
    const [headingId, setHeadingId] = useState<string>()
    return (
        <DueAndMissedContext.Provider
            value={{ ...due, headingLevel, setHeadingId }}
        >
            <section
                aria-labelledby={headingId}
                className={cn('flex flex-col gap-2', className)}
            >
                {children ?? (
                    <>
                        <DueAndMissedHeading />
                        <DueAndMissedNotice />
                        <DueAndMissedList />
                        <DueAndMissedEmpty />
                    </>
                )}
            </section>
        </DueAndMissedContext.Provider>
    )
}
