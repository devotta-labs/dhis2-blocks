import { flagsIn } from '../lib/flags'
import { recordedAnswer } from '../ui/answer'
import { useEventFormContext } from '../ui/context'
import { fieldModel } from '../ui/FormField'
import type { EventFormValue } from './useEventForm'

/** One warning or error the rules give the form now. */
export interface EventFormFlag {
    /** The field it is about; absent for one about the form as a whole. */
    fieldId?: string
    /** The field's label. */
    label?: string
    /** The field's answer as text, as the summary reads it; absent while it has none. */
    value?: string
    kind: 'warning' | 'error'
    text: string
}

const formFlags = (value: EventFormValue) => {
    const { form, rules, settings } = value
    const { outcome } = rules
    if (outcome === undefined) {
        return [] satisfies EventFormFlag[]
    }
    const onFields = form.sections.flatMap(({ fieldIds }) =>
        fieldIds.flatMap((fieldId) => {
            const field = form.fields.get(fieldId)
            const flags = flagsIn(outcome.messages.get(fieldId))
            if (
                field === undefined ||
                outcome.hidden.has(fieldId) ||
                flags.length === 0
            ) {
                return []
            }
            const model = fieldModel(field, value)
            const answer =
                model.value === undefined || model.value === ''
                    ? undefined
                    : recordedAnswer(
                          field,
                          model.value,
                          model.valueName,
                          settings
                      )
            return flags.map(
                ({ kind, text }) =>
                    ({
                        fieldId,
                        label: field.label,
                        ...(answer !== undefined && { value: answer }),
                        kind,
                        text,
                    }) satisfies EventFormFlag
            )
        })
    )
    const onForm = flagsIn(outcome.messages.get('form')).map(
        ({ kind, text }) => ({ kind, text }) satisfies EventFormFlag
    )
    return [...onFields, ...onForm]
}

/**
 * Inside `EventForm`: the warnings and errors the rules give the form now, in page order, on the fields they show and
 * then the form's own. Messages that speak to completing are left out.
 */
export const useEventFormFlags = () => {
    const value = useEventFormContext()
    const flags: EventFormFlag[] = formFlags(value)
    return flags
}
