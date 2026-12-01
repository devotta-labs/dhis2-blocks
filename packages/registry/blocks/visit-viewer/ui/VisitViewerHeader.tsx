import i18n from '@dhis2/d2-i18n'
import type { ReactNode } from 'react'
import { cn } from '@/components/dhis2/ui/cn'
import { formatDhis2Value } from '@/components/dhis2-value-display'
import { useVisitViewerContext } from './context'

/**
 * The visit's heading, `Visit on <date>` in the visit's calendar, and how many forms it holds; `children`, such as the
 * host's actions, sit beside the heading.
 */
export const VisitViewerHeader = ({
    children,
    className,
}: {
    children?: ReactNode
    className?: string
}) => {
    const { date, settings, entries, headingLevel } = useVisitViewerContext()
    const Heading = `h${headingLevel}` as const
    const day = formatDhis2Value(
        date,
        { valueType: 'DATE' },
        { calendar: settings.calendar }
    )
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
                    {i18n.t('Visit on {{date}}', {
                        date: day,
                        interpolation: { escapeValue: false },
                    })}
                </Heading>
                {count === 0 ? null : (
                    <p className="m-0 text-sm text-dhis2-muted-foreground">
                        {count === 1
                            ? i18n.t('1 form')
                            : i18n.t('{{count}} forms', { count })}
                    </p>
                )}
            </div>
            {children === undefined ? null : (
                <div className="flex flex-wrap items-center gap-2">
                    {children}
                </div>
            )}
        </div>
    )
}
