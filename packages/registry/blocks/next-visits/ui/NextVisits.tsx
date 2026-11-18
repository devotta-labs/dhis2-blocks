import { useState } from 'react'
import type { ReactNode } from 'react'
import { cn } from '@/components/dhis2/ui/cn'
import { useVisitFormVisit } from '@/components/visit-form'
import type { VisitSchedule } from '@/components/visit-schedule'
import { NextVisitsContext } from './context'
import { NextVisitsHeading } from './NextVisitsHeading'
import { NextVisitsList } from './NextVisitsList'

export interface NextVisitsProps {
    schedule: VisitSchedule
    /** The heading's level: the forms' by default. */
    headingLevel?: 2 | 3 | 4
    children?: ReactNode
    className?: string
}

/** Her next visit per programme, booked in the visit's save, as a `section` named by its heading. Inside `VisitForm`. */
export const NextVisits = ({
    schedule,
    headingLevel = 2,
    children,
    className,
}: NextVisitsProps) => {
    // Throws outside VisitForm, as its parts do.
    useVisitFormVisit()
    const [headingId, setHeadingId] = useState<string>()
    return (
        <NextVisitsContext.Provider
            value={{ schedule, headingLevel, setHeadingId }}
        >
            <section
                aria-labelledby={headingId}
                className={cn('flex flex-col gap-2', className)}
            >
                {children ?? (
                    <>
                        <NextVisitsHeading />
                        <NextVisitsList />
                    </>
                )}
            </section>
        </NextVisitsContext.Provider>
    )
}
