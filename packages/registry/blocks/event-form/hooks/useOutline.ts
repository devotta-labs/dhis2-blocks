import { useEffect, useRef } from 'react'
import { sameValues } from '@/components/program-rules'
import type { FormState } from '../lib/formState'
import type { StageForm, Values } from '../lib/metadata'
import { outlineOf, sameOutline } from '../lib/outline'
import type { EventFormOutlineState } from '../lib/outline'
import type { EventFormProps } from '../ui/EventForm'
import type { FormRules } from './useFormRules'

/** Without an outcome the rules failed, and the form is read-only: nothing is hidden, flagged or left to enter. */
const NO_RULES = {
    hidden: new Map(),
    messages: new Map(),
    required: new Set<string>(),
}

/**
 * The form's outline. It and the values the rules settle on are reported once the form has loaded, then only when
 * they change: hosts keep them in state.
 */
export const useOutline = (
    { onOutlineChange, onValuesChange }: EventFormProps,
    formId: string,
    form: StageForm,
    { status, outcome }: FormRules,
    { entered, summary }: FormState
): EventFormOutlineState => {
    const values = outcome?.effective ?? entered
    const outline = outlineOf({
        formId,
        sections: form.sections,
        outcome: outcome ?? NO_RULES,
        values,
        validation: summary,
    })
    // Read through a ref, so a host passing new functions on every render is not called again.
    const callbacks = useRef({ onOutlineChange, onValuesChange })
    useEffect(() => {
        callbacks.current = { onOutlineChange, onValuesChange }
    })
    const reported = useRef<{
        outline?: EventFormOutlineState
        values?: Values
    }>({})
    useEffect(() => {
        if (status === 'loading') {
            return
        }
        const last = reported.current
        if (last.outline === undefined || !sameOutline(last.outline, outline)) {
            last.outline = outline
            callbacks.current.onOutlineChange?.(outline)
        }
        if (last.values === undefined || !sameValues(last.values, values)) {
            last.values = values
            callbacks.current.onValuesChange?.(values)
        }
    })
    return outline
}
