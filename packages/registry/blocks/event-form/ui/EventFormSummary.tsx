import i18n from '@dhis2/d2-i18n'
import type { ReactNode } from 'react'
import { cn } from '@/components/dhis2/ui/cn'
import { formatDhis2Value } from '@/components/dhis2-value-display'
import type { ValueMeta } from '@/components/dhis2-value-display'
import type { Field, ValueSettings } from '@/components/dhis2-value-types'
import type { FormField as StageField } from '../lib/metadata'
import { useEventFormContext } from './context'
import { fieldModel } from './FormField'

const FILE_TYPES = new Set(['FILE_RESOURCE', 'IMAGE'])

/** An option set this small prints as a box per option; a longer one as a line to write on. */
const MAX_BOXES = 6

const metaOf = ({ valueType, options }: Field): ValueMeta => ({
    valueType,
    optionSet: options && {
        options: options.map(({ code, name }) => ({ code, displayName: name })),
    },
})

interface Row {
    key: string
    label: ReactNode
    value: ReactNode
}

const RowItem = ({ label, value }: Omit<Row, 'key'>) => (
    <div className="grid grid-cols-[minmax(0,2fr)_minmax(0,3fr)] gap-x-4 border-b border-dhis2-border py-1 break-inside-avoid">
        <dt className="text-dhis2-muted-foreground">{label}</dt>
        <dd className="m-0 min-w-0 wrap-anywhere">{value}</dd>
    </div>
)

const RuledLine = () => (
    <span
        aria-hidden="true"
        className="block h-6 border-b border-dhis2-foreground"
    />
)

const Boxes = ({ names }: { names: readonly string[] }) => (
    <ul className="m-0 flex list-none flex-wrap gap-x-4 gap-y-1 p-0">
        {names.map((name) => (
            <li key={name} className="flex items-center gap-1.5">
                <span
                    aria-hidden="true"
                    className="inline-block size-3 shrink-0 border border-dhis2-foreground"
                />
                {name}
            </li>
        ))}
    </ul>
)

/** Room to write one field's answer: a box per choice for a short choice, else ruled lines. */
const blankAnswer = (
    { valueType, options }: Field,
    hiddenOptions: ReadonlySet<string> | undefined
): ReactNode => {
    if (options !== undefined) {
        const shown = options.filter(({ code }) => !hiddenOptions?.has(code))
        return shown.length <= MAX_BOXES ? (
            <Boxes names={shown.map(({ name }) => name)} />
        ) : (
            <RuledLine />
        )
    }
    switch (valueType) {
        case 'BOOLEAN':
            return <Boxes names={[i18n.t('Yes'), i18n.t('No')]} />
        case 'TRUE_ONLY':
            return <Boxes names={[i18n.t('Yes')]} />
        case 'LONG_TEXT':
            return (
                <>
                    <RuledLine />
                    <RuledLine />
                    <RuledLine />
                </>
            )
        default:
            return <RuledLine />
    }
}

/** One answer as text: a stored name where the form knows one, a file's name, else the value as its type reads. */
const recordedAnswer = (
    field: StageField,
    value: string,
    valueName: string | undefined,
    settings: ValueSettings
): string => {
    if (FILE_TYPES.has(field.field.valueType)) {
        return valueName ?? i18n.t('File attached')
    }
    return (
        valueName ??
        formatDhis2Value(value, metaOf(field.field), {
            calendar: settings.calendar,
        })
    )
}

/**
 * The form as text, for printing: the event date unless the host dates it, then each section the rules show, its name
 * a heading over a list of label and answer. As a record it lists only answered fields and the sections that have one;
 * with `blank`, every field the rules show, with a box per option of a short choice and ruled lines for the rest.
 * Categories and the location are left out.
 */
export const EventFormSummary = ({
    blank = false,
    className,
}: {
    /** Lists every field the rules show with room to write, in place of what was recorded. */
    blank?: boolean
    className?: string
}) => {
    const value = useEventFormContext()
    const { form, settings, state, rules, hostDate, headingLevel } = value
    const Heading = `h${headingLevel}` as const
    const hidden = rules.outcome?.hidden

    const dateRow = ((): Row | undefined => {
        if (hostDate || (!blank && !state.eventDate)) {
            return undefined
        }
        return {
            key: 'date',
            label: form.eventDateLabel,
            value: blank ? (
                <RuledLine />
            ) : (
                formatDhis2Value(
                    state.eventDate,
                    { valueType: 'DATE' },
                    { calendar: settings.calendar }
                )
            ),
        }
    })()

    const sections = form.sections.flatMap((section) => {
        const rows = section.fieldIds.flatMap((fieldId): Row[] => {
            const field = form.fields.get(fieldId)
            if (field === undefined || hidden?.has(fieldId)) {
                return []
            }
            const model = fieldModel(field, value)
            if (blank) {
                return [
                    {
                        key: fieldId,
                        label: model.required ? (
                            <>
                                {field.label}{' '}
                                <span className="text-xs">
                                    {i18n.t('Required')}
                                </span>
                            </>
                        ) : (
                            field.label
                        ),
                        value: blankAnswer(field.field, model.hiddenOptions),
                    },
                ]
            }
            if (model.value === undefined || model.value === '') {
                return []
            }
            return [
                {
                    key: fieldId,
                    label: field.label,
                    value: recordedAnswer(
                        field,
                        model.value,
                        model.valueName,
                        settings
                    ),
                },
            ]
        })
        return rows.length === 0 ? [] : [{ section, rows }]
    })

    const list = (rows: readonly Row[]) => (
        <dl className="m-0 flex flex-col">
            {rows.map(({ key, ...row }) => (
                <RowItem key={key} {...row} />
            ))}
        </dl>
    )

    return (
        <div
            data-slot="event-form-summary"
            className={cn('text-sm text-dhis2-foreground', className)}
        >
            {!blank && dateRow === undefined && sections.length === 0 ? (
                <p className="m-0 text-dhis2-muted-foreground">
                    {i18n.t('Nothing recorded')}
                </p>
            ) : null}
            {/* Spaced by margins, so a host may show it with any display. */}
            {dateRow === undefined ? null : (
                <div className="mt-4 first:mt-0">{list([dateRow])}</div>
            )}
            {sections.map(({ section, rows }) => (
                <div key={section.id} className="mt-4 first:mt-0">
                    {section.name === undefined ? null : (
                        <Heading className="m-0 mb-1 text-sm font-semibold">
                            {section.name}
                        </Heading>
                    )}
                    {list(rows)}
                </div>
            ))}
        </div>
    )
}
