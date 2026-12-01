import i18n from '@dhis2/d2-i18n'
import { useId, useMemo } from 'react'
import { cn } from '@/components/dhis2/ui/cn'
import { formatDhis2Value, storedDay } from '@/components/dhis2-value-display'
import { bookedWith } from '../lib/booked'
import { useVisitViewerContext } from './context'
import { ProgrammeTag } from './ProgrammeTag'

/**
 * `Next visits`: what was booked in the same sitting as the visit, soonest first, each its stage, its programme as a
 * tag and the day it is booked for. Nothing with none, or under a source without `reads`.
 */
export const VisitViewerBooked = ({ className }: { className?: string }) => {
    const { date, settings, record, stored, programs, headingLevel, open } =
        useVisitViewerContext()
    const headingId = useId()
    const rows = useMemo(() => {
        if (record === undefined) {
            return []
        }
        return bookedWith(record, [...stored.values()], date).flatMap(
            (event) => {
                const program = programs.find(({ id }) => id === event.program)
                const stage = program?.stages.find(
                    ({ id }) => id === event.programStage
                )
                const day = storedDay(event.scheduledAt ?? '')
                return program === undefined ||
                    stage === undefined ||
                    day === undefined
                    ? []
                    : [{ id: event.event, program, stage, day }]
            }
        )
    }, [record, stored, date, programs])
    if (rows.length === 0 || !open) {
        return null
    }
    const Heading = headingLevel === 2 ? 'h3' : 'h4'
    return (
        <section
            data-slot="visit-viewer-booked"
            aria-labelledby={headingId}
            className={cn(
                'flex flex-col gap-2 border-t border-dhis2-border pt-3',
                className
            )}
        >
            <Heading
                id={headingId}
                className="m-0 text-base font-semibold text-dhis2-foreground"
            >
                {i18n.t('Next visits')}
            </Heading>
            <ul className="m-0 flex max-w-xl list-none flex-col p-0 text-sm">
                {rows.map(({ id, program, stage, day }) => (
                    <li
                        key={id}
                        className="flex flex-wrap items-center gap-x-2 gap-y-1 border-b border-dhis2-border py-1 last:border-b-0"
                    >
                        <span className="min-w-0 wrap-anywhere text-dhis2-foreground">
                            {stage.name}
                        </span>{' '}
                        <ProgrammeTag name={program.name} />{' '}
                        <time
                            dateTime={day}
                            className="ms-auto text-dhis2-muted-foreground"
                        >
                            {formatDhis2Value(
                                day,
                                { valueType: 'DATE' },
                                { calendar: settings.calendar }
                            )}
                        </time>
                    </li>
                ))}
            </ul>
        </section>
    )
}
