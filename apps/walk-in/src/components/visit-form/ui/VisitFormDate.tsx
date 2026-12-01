import i18n from '@dhis2/d2-i18n'
import { formatDhis2Value } from '@/components/dhis2-value-display'
import { ValueInput } from '@/components/dhis2-value-input'
import { useVisitFormContext } from './context'

const DATE = { valueType: 'DATE' }

const AS_IS = { escapeValue: false }

/**
 * The visit's date, which new forms take; a saved form keeps its own. In print, the date as text, unless the forms are
 * sheets, which print their own.
 */
export const VisitFormDate = () => {
    const { formId, date, onDateChange, settings } = useVisitFormContext()
    const formatted = formatDhis2Value(date, DATE, {
        calendar: settings.calendar,
    })
    return (
        <>
            <div className="print:hidden">
                <ValueInput
                    id={`${formId}-date`}
                    field={DATE}
                    settings={settings}
                    label={i18n.t('Visit date')}
                    value={date}
                    onChange={(value) => {
                        if (value) {
                            onDateChange?.(value)
                        }
                    }}
                    required
                    readOnly={
                        onDateChange === undefined
                            ? i18n.t('Set where the visit was opened')
                            : undefined
                    }
                />
            </div>
            <p className="m-0 hidden text-sm print:block print:group-has-[[data-look=sheets]]/visit:hidden">
                {i18n.t('Visit date: {{date}}', {
                    nsSeparator: '::',
                    interpolation: AS_IS,
                    date: formatted,
                })}
            </p>
        </>
    )
}
