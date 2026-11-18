import i18n from '@dhis2/d2-i18n'
import { Button } from '@/components/dhis2/ui/button'
import {
    Popover,
    PopoverContent,
    PopoverTitle,
    PopoverTrigger,
} from '@/components/dhis2/ui/popover'
import { formatDhis2Value } from '@/components/dhis2-value-display'
import type { Field, ValueSettings } from '@/components/dhis2-value-types'

/** A field's earlier values by data element, each list newest first. */
export type EventFormHistory = Readonly<
    Record<string, ReadonlyArray<{ occurredAt: string; value: string }>>
>

// Field labels are text, not HTML.
const AS_IS = { nsSeparator: '::', interpolation: { escapeValue: false } }

// shortcut: a drawn polyline, no axes or tooltip; the list beside it is the readable form.
const Sparkline = ({ values }: { values: readonly number[] }) => {
    const min = Math.min(...values)
    const span = Math.max(...values) - min || 1
    const points = values
        .map(
            (value, i) =>
                `${(i / (values.length - 1)) * 100},${22 - ((value - min) / span) * 20}`
        )
        .join(' ')
    return (
        <svg
            viewBox="0 0 100 24"
            className="h-6 w-full text-dhis2-primary"
            aria-hidden="true"
        >
            <polyline
                points={points}
                fill="none"
                stroke="currentColor"
                strokeWidth="2"
                vectorEffect="non-scaling-stroke"
            />
        </svg>
    )
}

/**
 * The field's earlier values in a popover that opens on demand: each with the day it was recorded, newest first, and
 * for a number a line over them. It makes no request; the values come from the host.
 */
export const FieldHistory = ({
    label,
    field,
    entries,
    settings,
}: {
    label: string
    field: Field
    entries: NonNullable<EventFormHistory[string]>
    settings: ValueSettings
}) => {
    const options = field.options?.map(({ code, name }) => ({
        code,
        displayName: name,
    }))
    const meta = {
        valueType: field.valueType,
        optionSet: options && { options },
    }
    const { calendar } = settings
    // Option codes are categories, so only a plain number is plotted.
    const numbers =
        options === undefined &&
        /^(NUMBER|INTEGER|PERCENTAGE|UNIT_INTERVAL)/.test(field.valueType)
            ? entries.map(({ value }) => Number(value))
            : []
    return (
        <Popover>
            <PopoverTrigger
                render={
                    <Button
                        variant="ghost"
                        size="icon-sm"
                        aria-label={i18n.t('Earlier values for {{label}}', {
                            ...AS_IS,
                            label,
                        })}
                    />
                }
            >
                <svg
                    viewBox="0 0 16 16"
                    aria-hidden="true"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="1.5"
                >
                    <circle cx="8" cy="8" r="6" />
                    <path d="M8 4.5V8l2.5 1.5" />
                </svg>
            </PopoverTrigger>
            <PopoverContent align="start" className="w-72">
                <PopoverTitle>
                    {i18n.t('Earlier values: {{label}}', { ...AS_IS, label })}
                </PopoverTitle>
                {numbers.length >= 2 && numbers.every(Number.isFinite) ? (
                    <Sparkline values={[...numbers].reverse()} />
                ) : null}
                <ul className="m-0 flex list-none flex-col gap-1 p-0">
                    {entries.map(({ occurredAt, value }, index) => (
                        <li
                            key={`${index}-${occurredAt}`}
                            className="flex justify-between gap-4"
                        >
                            <span>
                                {formatDhis2Value(value, meta, { calendar })}
                            </span>
                            <span className="text-dhis2-muted-foreground">
                                {formatDhis2Value(
                                    occurredAt,
                                    { valueType: 'DATE' },
                                    { calendar }
                                )}
                            </span>
                        </li>
                    ))}
                </ul>
            </PopoverContent>
        </Popover>
    )
}
