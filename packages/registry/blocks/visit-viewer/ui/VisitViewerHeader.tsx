import i18n from '@dhis2/d2-i18n'
import {
    IconCheckmarkCircle16,
    IconChevronRight16,
    IconErrorFilled16,
    IconWarningFilled16,
} from '@dhis2/ui-icons'
import { Fragment } from 'react'
import type { ReactNode } from 'react'
import { cn } from '@/components/dhis2/ui/cn'
import { formatDhis2Value, storedDay } from '@/components/dhis2-value-display'
import { bookedWith } from '../lib/booked'
import { useVisitViewerContext } from './context'

const Marked = ({
    icon,
    className,
    children,
}: {
    icon: ReactNode
    className: string
    children: ReactNode
}) => (
    <span className={cn('inline-flex items-center gap-1', className)}>
        <span aria-hidden="true" className="flex shrink-0">
            {icon}
        </span>
        {children}
    </span>
)

const ClosedLine = () => {
    const { date, settings, entries, stored, record, flags } =
        useVisitViewerContext()
    const flagged = entries.flatMap((entry) => flags.get(entry.key) ?? [])
    const error = flagged.some(({ kind }) => kind === 'error')
    const completed =
        entries.length > 0 &&
        entries.every((entry) => stored.get(entry.key)?.status === 'COMPLETED')
    const next =
        record === undefined
            ? undefined
            : storedDay(
                  bookedWith(record, [...stored.values()], date)[0]
                      ?.scheduledAt ?? ''
              )
    const parts = [
        entries.length === 0 ? (
            i18n.t('Nothing recorded on this date')
        ) : (
            <span className="min-w-0 wrap-anywhere text-dhis2-foreground">
                {entries.map(({ title }) => title).join(', ')}
            </span>
        ),
        flagged.length === 0 ? undefined : (
            <Marked
                icon={error ? <IconErrorFilled16 /> : <IconWarningFilled16 />}
                className={cn(
                    'font-medium',
                    error ? 'text-dhis2-destructive' : 'text-dhis2-warning'
                )}
            >
                {i18n.t('{{count}} to look at', { count: flagged.length })}
            </Marked>
        ),
        completed ? (
            <Marked
                icon={<IconCheckmarkCircle16 />}
                className="font-medium text-dhis2-success"
            >
                {i18n.t('Completed')}
            </Marked>
        ) : undefined,
        next === undefined ? undefined : (
            <span>
                {i18n.t('Next visit {{date}}', {
                    date: formatDhis2Value(
                        next,
                        { valueType: 'DATE' },
                        { calendar: settings.calendar }
                    ),
                    interpolation: { escapeValue: false },
                })}
            </span>
        ),
    ].filter((part) => part !== undefined)
    return (
        <p
            data-slot="visit-viewer-closed-line"
            className="m-0 flex flex-wrap items-center gap-x-2 gap-y-0.5 ps-5.5 text-sm text-dhis2-muted-foreground"
        >
            {parts.map((part, index) => (
                // oxlint-disable-next-line react/no-array-index-key -- the line's parts keep their order
                <Fragment key={index}>
                    {index === 0 ? null : <span aria-hidden="true">·</span>}
                    {part}
                </Fragment>
            ))}
        </p>
    )
}

/**
 * The visit's heading, `Visit on <date>` in the visit's calendar, and how many forms it holds; `children`, such as the
 * host's actions, sit beside the heading. In a collapsible visit the heading is the button that opens and closes it,
 * and while it is closed the line under it says the visit: its forms, how many flags, `Completed` when every form is,
 * and the next visit booked.
 */
export const VisitViewerHeader = ({
    children,
    className,
}: {
    children?: ReactNode
    className?: string
}) => {
    const {
        date,
        settings,
        entries,
        headingLevel,
        collapsible,
        open,
        toggle,
        viewerId,
    } = useVisitViewerContext()
    const Heading = `h${headingLevel}` as const
    const title = i18n.t('Visit on {{date}}', {
        date: formatDhis2Value(
            date,
            { valueType: 'DATE' },
            { calendar: settings.calendar }
        ),
        interpolation: { escapeValue: false },
    })
    const count = entries.length
    return (
        <div
            data-slot="visit-viewer-header"
            className={cn(
                'flex flex-wrap items-center gap-x-4 gap-y-2',
                className
            )}
        >
            <div className="flex min-w-48 flex-1 flex-col gap-0.5">
                <Heading className="m-0 text-lg font-semibold text-dhis2-foreground">
                    {collapsible ? (
                        <button
                            type="button"
                            aria-expanded={open}
                            aria-controls={
                                count === 0 ? undefined : `${viewerId}-forms`
                            }
                            onClick={toggle}
                            className="group -mx-1.5 flex max-w-full cursor-pointer items-center gap-1.5 rounded-md border-0 bg-transparent px-1.5 py-0.5 text-start font-[inherit] text-[length:inherit] text-[color:inherit] hover:bg-dhis2-accent focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-dhis2-ring focus-visible:outline-solid"
                        >
                            <span
                                aria-hidden="true"
                                className="flex shrink-0 text-dhis2-muted-foreground transition-transform duration-100 group-aria-expanded:rotate-90 motion-reduce:transition-none print:hidden rtl:-scale-x-100 rtl:group-aria-expanded:-rotate-90"
                            >
                                <IconChevronRight16 />
                            </span>
                            <span className="min-w-0 wrap-anywhere">
                                {title}
                            </span>
                        </button>
                    ) : (
                        title
                    )}
                </Heading>
                {open && count > 0 ? (
                    <p
                        className={cn(
                            'm-0 text-sm text-dhis2-muted-foreground',
                            collapsible && 'ps-5.5'
                        )}
                    >
                        {count === 1
                            ? i18n.t('1 form')
                            : i18n.t('{{count}} forms', { count })}
                    </p>
                ) : null}
                {open ? null : <ClosedLine />}
            </div>
            {children === undefined ? null : (
                <div className="flex flex-wrap items-center gap-2">
                    {children}
                </div>
            )}
        </div>
    )
}
