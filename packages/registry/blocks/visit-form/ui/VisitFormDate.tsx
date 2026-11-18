import i18n from '@dhis2/d2-i18n'
import { ValueInput } from '@/components/dhis2-value-input'
import { useVisitFormContext } from './context'

const DATE = { valueType: 'DATE' }

/** The visit's date, which new forms take; a saved form keeps its own. */
export const VisitFormDate = () => {
    const { formId, date, onDateChange, settings } = useVisitFormContext()
    return (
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
    )
}
