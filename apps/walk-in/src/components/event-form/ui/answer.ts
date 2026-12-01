import i18n from '@dhis2/d2-i18n'
import { formatDhis2Value } from '@/components/dhis2-value-display'
import type { ValueMeta } from '@/components/dhis2-value-display'
import type { Field, ValueSettings } from '@/components/dhis2-value-types'
import type { FormField as StageField } from '../lib/metadata'

const FILE_TYPES = new Set(['FILE_RESOURCE', 'IMAGE'])

const metaOf = ({ valueType, options }: Field) =>
    ({
        valueType,
        optionSet: options && {
            options: options.map(({ code, name }) => ({
                code,
                displayName: name,
            })),
        },
    }) satisfies ValueMeta

/** One answer as text: a stored name where the form knows one, a file's name, else the value as its type reads. */
export const recordedAnswer = (
    field: StageField,
    value: string,
    valueName: string | undefined,
    settings: ValueSettings
) => {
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
