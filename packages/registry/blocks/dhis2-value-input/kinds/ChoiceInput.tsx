import i18n from '@dhis2/d2-i18n'
import { IconCross16 } from '@dhis2/ui-icons'
import { useId, useMemo, useRef } from 'react'
import type { ReactNode } from 'react'
import { formatDhis2Value } from '@/components/dhis2-value-display'
import type { ValueMeta } from '@/components/dhis2-value-display'
import { cellKind } from '@/components/dhis2-value-types'
import type {
    Field,
    Option,
    ValueSettings,
} from '@/components/dhis2-value-types'
import { Button } from '@/components/dhis2/ui/button'
import { Checkbox } from '@/components/dhis2/ui/checkbox'
import {
    FieldContent,
    FieldDescription,
    FieldItem,
    FieldLabel,
    FieldTitle,
} from '@/components/dhis2/ui/field'
import { RadioGroup, RadioGroupItem } from '@/components/dhis2/ui/radio-group'
import { focusInto } from '../focusInto'
import type { useDraft } from '../useDraft'
import { OptionComboInput } from './OptionComboInput'
import { YesNoButtons } from './YesNoButtons'

/** Up to this many visible options are radios, or a multi-select's boxes; more are searched. */
export const RADIO_LIMIT = 5

const NO_OPTIONS: ReadonlyArray<Option> = []

/** The options a person can see. Held ones a rule hid do not count: a pick that drops one must not change the control. */
export const visibleCount = (
    options: ReadonlyArray<Option>,
    hiddenOptions: ReadonlySet<string> | undefined
) => options.filter(({ code }) => !hiddenOptions?.has(code)).length

/** Whether a choice field is a group named by its title: Yes/No buttons, or the radios of an option set of five or fewer visible options. */
export const asGroup = (
    field: Field,
    hiddenOptions: ReadonlySet<string> | undefined
) => {
    const kind = cellKind(field)
    return (
        kind === 'boolean' ||
        (kind === 'option' &&
            visibleCount(field.options ?? NO_OPTIONS, hiddenOptions) <=
                RADIO_LIMIT)
    )
}

const yesNo = () => [
    { code: 'true', name: i18n.t('Yes') },
    { code: 'false', name: i18n.t('No') },
]

/** The options a person may choose: those a rule hid are left out, unless the field holds one. */
export const offeredOptions = (
    options: ReadonlyArray<Option>,
    hiddenOptions: ReadonlySet<string> | undefined,
    value: string | undefined
) =>
    hiddenOptions === undefined
        ? options
        : options.filter(
              ({ code }) => !hiddenOptions.has(code) || code === value
          )

/**
 * The choice kinds, each pick reported at once: Yes/No as two buttons, a short option set as radios, an option set of
 * more than five visible options as a search, Yes-only as a checkbox. Without `required`, pressing the chosen Yes or No
 * again, or an option set's Clear, reports no value. Options a rule hid are not offered, unless the field holds one.
 */
export const ChoiceInput = ({
    id,
    title,
    titleAside,
    describedBy,
    invalid,
    field,
    value,
    hiddenOptions,
    settings,
    draft,
    readOnly,
    required,
    onChange,
    tabIndex,
}: {
    id: string
    /** A group's name, shown above it. */
    title: ReactNode
    /** Shown beside the title, such as a host's marker; not part of the group's name. */
    titleAside?: ReactNode
    /** The ids of what describes the field, for the Yes/No buttons' group: a field's own controls are linked by the field. */
    describedBy: string | undefined
    /** Shown on the Yes/No buttons, which the field cannot mark itself. */
    invalid: boolean
    field: Field
    value: string | undefined
    settings: ValueSettings
    /** The text typed into a long option set's search. */
    draft: ReturnType<typeof useDraft>
    hiddenOptions: ReadonlySet<string> | undefined
    readOnly: boolean
    required: boolean
    onChange(value: string | null): void
    /** For a read-only choice: its controls' place in the Tab order. */
    tabIndex?: number
}) => {
    const box = useRef<HTMLDivElement>(null)
    const titleId = useId()
    const skipped = tabIndex === undefined ? {} : { tabIndex }
    const kind = cellKind(field)
    const options = useMemo(
        () => (kind === 'boolean' ? yesNo() : (field.options ?? NO_OPTIONS)),
        [kind, field.options]
    )
    const offered = useMemo(
        () => offeredOptions(options, hiddenOptions, value),
        [options, hiddenOptions, value]
    )
    const known = options.some(({ code }) => code === value)

    if (kind === 'trueOnly') {
        return (
            <Checkbox
                id={id}
                checked={value === 'true'}
                readOnly={readOnly}
                {...skipped}
                aria-required={required || undefined}
                onCheckedChange={(checked) => onChange(checked ? 'true' : null)}
            />
        )
    }
    const meta: ValueMeta = {
        valueType: field.valueType,
        optionSet: { options: [] },
    }
    const shown = formatDhis2Value(value, meta, {
        calendar: settings.calendar,
    })
    const clear = () => {
        onChange(null)
        box.current?.querySelector<HTMLElement>('[role="radio"]')?.focus()
    }
    const clearButton =
        required || readOnly || value === undefined ? null : (
            <Button
                type="button"
                size="sm"
                variant="ghost"
                className="-ms-1.5 text-dhis2-muted-foreground hover:text-dhis2-foreground"
                onClick={clear}
            >
                <IconCross16 />
                {i18n.t('Clear')}
            </Button>
        )
    const yesNoButtons =
        kind === 'boolean' ? (
            <YesNoButtons
                id={id}
                labelledBy={titleId}
                describedBy={describedBy}
                options={offered}
                value={value}
                invalid={invalid}
                readOnly={readOnly}
                tabIndex={tabIndex}
                onChange={(next) => {
                    if (next !== null || !required) {
                        onChange(next)
                    }
                }}
            />
        ) : undefined
    const radios =
        kind !== 'boolean' && asGroup(field, hiddenOptions) ? (
            <RadioGroup
                id={id}
                aria-labelledby={titleId}
                tabIndex={-1}
                onFocus={focusInto(
                    '[role="radio"][aria-checked="true"]',
                    '[role="radio"]'
                )}
                value={known ? value : ''}
                readOnly={readOnly}
                aria-required={required || undefined}
                onValueChange={(code: string) => onChange(code)}
                className="flex flex-col gap-2"
            >
                {offered.map(({ code, name, description }) => (
                    <FieldItem key={code}>
                        <RadioGroupItem value={code} {...skipped} />
                        {description === undefined ? (
                            <FieldLabel className="cursor-pointer">
                                {name}
                            </FieldLabel>
                        ) : (
                            <FieldContent>
                                <FieldLabel className="cursor-pointer">
                                    {name}
                                </FieldLabel>
                                <FieldDescription>
                                    {description}
                                </FieldDescription>
                            </FieldContent>
                        )}
                    </FieldItem>
                ))}
            </RadioGroup>
        ) : undefined
    const group = yesNoButtons ?? radios
    const titleRow =
        titleAside === undefined ? (
            <FieldTitle id={titleId}>{title}</FieldTitle>
        ) : (
            <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
                <FieldTitle id={titleId}>{title}</FieldTitle>
                {titleAside}
            </div>
        )
    return (
        <div ref={box} className="flex flex-col gap-2">
            {group === undefined ? (
                <OptionComboInput
                    id={id}
                    offered={offered}
                    value={value}
                    draft={draft}
                    readOnly={readOnly}
                    required={required}
                    skipped={skipped}
                />
            ) : (
                titleRow
            )}
            {group}
            {value !== undefined && !known ? (
                <p className="text-sm text-dhis2-muted-foreground">{shown}</p>
            ) : null}
            {radios !== undefined && clearButton ? (
                <div>{clearButton}</div>
            ) : null}
        </div>
    )
}
