import i18n from '@dhis2/d2-i18n'
import {
    IconErrorFilled16,
    IconErrorFilled24,
    IconWarningFilled16,
    IconWarningFilled24,
} from '@dhis2/ui-icons'
import { useId } from 'react'
import {
    Alert,
    AlertDescription,
    AlertTitle,
} from '@/components/dhis2/ui/alert'
import { cn } from '@/components/dhis2/ui/cn'
import type { EventFormFlag } from '@/components/event-form'
import { useVisitViewerContext } from './context'

const LOOKS = {
    error: {
        Icon: IconErrorFilled16,
        mark: 'text-dhis2-destructive-indicator',
        word: 'text-dhis2-destructive',
        say: () =>
            i18n.t('Error:', {
                nsSeparator: '::',
                interpolation: { escapeValue: false },
            }),
    },
    warning: {
        Icon: IconWarningFilled16,
        mark: 'text-dhis2-warning-indicator',
        word: 'text-dhis2-warning',
        say: () =>
            i18n.t('Warning:', {
                nsSeparator: '::',
                interpolation: { escapeValue: false },
            }),
    },
}

const Line = ({ flag, form }: { flag: EventFormFlag; form: string }) => {
    const { Icon, mark, word, say } = LOOKS[flag.kind]
    return (
        <li className="flex items-start gap-1.5">
            <span
                aria-hidden="true"
                className={cn('mt-0.5 flex shrink-0', mark)}
            >
                <Icon />
            </span>
            <span className="min-w-0 wrap-anywhere">
                <span className={cn('font-medium', word)}>{say()}</span>{' '}
                {flag.label === undefined ? null : (
                    <>
                        {flag.label}
                        {flag.value === undefined ? null : ` ${flag.value}`}
                        {': '}
                    </>
                )}
                {flag.text}{' '}
                <span className="text-dhis2-muted-foreground">· {form}</span>
            </span>
        </li>
    )
}

/**
 * What the rules flag across the visit's forms, one line each: the message, then the form it is in. Bordered whole in
 * the warning colour, or the error colour when any is an error; its heading is how many. Nothing with none.
 */
export const VisitViewerFlags = ({ className }: { className?: string }) => {
    const { entries, flags, headingLevel } = useVisitViewerContext()
    const headingId = useId()
    const lines = entries.flatMap((entry) =>
        (flags.get(entry.key) ?? []).map((flag) => ({ entry, flag }))
    )
    if (lines.length === 0) {
        return null
    }
    const error = lines.some(({ flag }) => flag.kind === 'error')
    const Heading = headingLevel === 2 ? 'h3' : 'h4'
    return (
        <Alert
            data-slot="visit-viewer-flags"
            variant={error ? 'destructive' : 'warning'}
            role="region"
            aria-labelledby={headingId}
            className={className}
        >
            {error ? <IconErrorFilled24 /> : <IconWarningFilled24 />}
            <AlertTitle>
                <Heading id={headingId} className="m-0 text-sm font-semibold">
                    {i18n.t('{{count}} to look at', { count: lines.length })}
                </Heading>
            </AlertTitle>
            <AlertDescription>
                <ul className="m-0 flex list-none flex-col gap-1 p-0">
                    {lines.map(({ entry, flag }, index) => (
                        <Line
                            // oxlint-disable-next-line react/no-array-index-key -- rule messages have no ids, and two can say the same
                            key={`${entry.key}-${index}`}
                            flag={flag}
                            form={entry.title}
                        />
                    ))}
                </ul>
            </AlertDescription>
        </Alert>
    )
}
