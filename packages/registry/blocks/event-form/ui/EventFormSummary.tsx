import i18n from '@dhis2/d2-i18n'
import { IconErrorFilled16, IconWarningFilled16 } from '@dhis2/ui-icons'
import type { ReactNode } from 'react'
import { cn } from '@/components/dhis2/ui/cn'
import { formatDhis2Value } from '@/components/dhis2-value-display'
import type { Field } from '@/components/dhis2-value-types'
import { flagsIn } from '../lib/flags'
import type { FlagMessage } from '../lib/flags'
import { recordedAnswer } from './answer'
import { useEventFormContext } from './context'
import { fieldModel } from './FormField'

const MAX_BOXES = 6

interface Row {
    key: string
    label: ReactNode
    value: ReactNode
    flags?: readonly FlagMessage[]
}

const FLAG_LOOKS = {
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

const FlagIcon = ({ kind }: { kind: FlagMessage['kind'] }) => {
    const { Icon, mark } = FLAG_LOOKS[kind]
    return (
        <span aria-hidden="true" className={cn('mt-0.5 flex shrink-0', mark)}>
            <Icon />
        </span>
    )
}

const FlagLines = ({
    flags,
    marked = false,
}: {
    flags: readonly FlagMessage[]
    marked?: boolean
}) => (
    <ul
        data-slot="event-form-summary-flags"
        className="m-0 flex list-none flex-col gap-0.5 p-0"
    >
        {flags.map(({ kind, text }, index) => (
            // oxlint-disable-next-line react/no-array-index-key -- rule messages have no ids, and two can say the same
            <li key={index} className="flex items-start gap-1">
                {marked ? <FlagIcon kind={kind} /> : null}
                <span className="min-w-0">
                    <span className={cn('font-medium', FLAG_LOOKS[kind].word)}>
                        {FLAG_LOOKS[kind].say()}
                    </span>{' '}
                    {text}
                </span>
            </li>
        ))}
    </ul>
)

const Flagged = ({
    value,
    flags,
}: {
    value: ReactNode
    flags: readonly FlagMessage[]
}) => (
    <div className="flex flex-col gap-0.5">
        {value === undefined ? null : (
            <span className="flex items-start gap-1">
                <FlagIcon
                    kind={
                        flags.some(({ kind }) => kind === 'error')
                            ? 'error'
                            : 'warning'
                    }
                />
                <span className="min-w-0">{value}</span>
            </span>
        )}
        <FlagLines flags={flags} />
    </div>
)

const RowItem = ({
    label,
    value,
    flags,
    columns,
}: Omit<Row, 'key'> & { columns: boolean }) => (
    <div
        className={cn(
            'grid border-b border-dhis2-border py-1 break-inside-avoid',
            columns
                ? 'col-span-full grid-cols-subgrid'
                : 'grid-cols-[minmax(0,2fr)_minmax(0,3fr)] gap-x-4'
        )}
    >
        <dt className="text-dhis2-muted-foreground">{label}</dt>
        <dd className="m-0 min-w-0 wrap-anywhere">
            {flags === undefined ? (
                value
            ) : (
                <Flagged value={value} flags={flags} />
            )}
        </dd>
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

const blankAnswer = (
    { valueType, options }: Field,
    hiddenOptions: ReadonlySet<string> | undefined
) => {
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

/**
 * The form as text, for printing: the event date unless the host dates it, then each section the rules show, its name
 * a heading over a list of label and answer. As a record it lists only answered fields and the sections that have one;
 * with `blank`, every field the rules show, with a box per option of a short choice and ruled lines for the rest.
 * Categories and the location are left out. With `flags`, a record also says the rules' warnings and errors: on the
 * answer they are about, a flagged field with no answer included, and the form's own above the sections.
 */
export const EventFormSummary = ({
    blank = false,
    flags = false,
    columns = false,
    className,
}: {
    /** Lists every field the rules show with room to write, in place of what was recorded. */
    blank?: boolean
    /** Marks each answer the rules warn about or give an error, with the messages under it; not with `blank`. */
    flags?: boolean
    /**
     * Lays the record out for a screen of any width: the sections side by side in as many columns as fit, each label
     * as wide as the labels need, and a label over its answer where a column is too narrow for both. Print is one
     * column either way.
     */
    columns?: boolean
    className?: string
}) => {
    const value = useEventFormContext()
    const { form, settings, state, rules, hostDate, headingLevel } = value
    const Heading = `h${headingLevel}` as const
    const hidden = rules.outcome?.hidden
    const flagged = flags && !blank
    const flagsOf = (key: string) =>
        flagged ? flagsIn(rules.outcome?.messages.get(key)) : []
    const formFlags = flagsOf('form')

    const dateRow = (() => {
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
        const rows = section.fieldIds.flatMap((fieldId) => {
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
            const fieldFlags = flagsOf(fieldId)
            if (model.value === undefined || model.value === '') {
                return fieldFlags.length === 0
                    ? []
                    : [
                          {
                              key: fieldId,
                              label: field.label,
                              value: undefined,
                              flags: fieldFlags,
                          },
                      ]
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
                    ...(fieldFlags.length > 0 && { flags: fieldFlags }),
                },
            ]
        })
        return rows.length === 0 ? [] : [{ section, rows }]
    })

    const list = (rows: readonly Row[]) => (
        <dl
            className={
                columns
                    ? 'm-0 grid grid-cols-[fit-content(60%)_minmax(0,1fr)] gap-x-4 @max-[18rem]:grid-cols-1'
                    : 'm-0 flex flex-col'
            }
        >
            {rows.map(({ key, ...row }) => (
                <RowItem key={key} columns={columns} {...row} />
            ))}
        </dl>
    )

    const sectionBlocks = (sectionClass: string) =>
        sections.map(({ section, rows }) => (
            <div key={section.id} className={sectionClass}>
                {section.name === undefined ? null : (
                    <Heading className="m-0 mb-1 text-sm font-semibold">
                        {section.name}
                    </Heading>
                )}
                {list(rows)}
            </div>
        ))

    return (
        <div
            data-slot="event-form-summary"
            className={cn('text-sm text-dhis2-foreground', className)}
        >
            {!blank &&
            dateRow === undefined &&
            formFlags.length === 0 &&
            sections.length === 0 ? (
                <p className="m-0 text-dhis2-muted-foreground">
                    {i18n.t('Nothing recorded')}
                </p>
            ) : null}
            {dateRow === undefined ? null : (
                <div className={cn('mt-4 first:mt-0', columns && '@container')}>
                    {list([dateRow])}
                </div>
            )}
            {formFlags.length === 0 ? null : (
                <div className="mt-4 first:mt-0">
                    <FlagLines flags={formFlags} marked />
                </div>
            )}
            {columns ? (
                <div className="mt-4 grid grid-cols-[repeat(auto-fill,minmax(min(24rem,100%),1fr))] gap-x-8 gap-y-4 first:mt-0 print:block">
                    {sectionBlocks('@container print:mt-4 print:first:mt-0')}
                </div>
            ) : (
                sectionBlocks('mt-4 first:mt-0')
            )}
        </div>
    )
}
