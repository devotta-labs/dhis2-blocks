import type { RuleMessage, RuleOutcome } from '@/components/program-rules'
import type { StageForm, Values } from './metadata'
import type { Validation } from './validate'

export interface EventFormOutlineSection {
    id: string
    /** Absent for the stage's unnamed section. */
    name?: string
    /** The id of the section's heading, to jump to. */
    anchorId: string
    /** True when the rules hide the whole section, or it has no fields: either way it draws no heading. */
    hidden: boolean
    /** True when the section has no fields at all, so no rule hides it. */
    empty: boolean
    /** Rule messages shown in the section now. */
    warnings: number
    errors: number
    /** Required fields in the section that are empty now, required by the stage or by a rule. */
    missing: number
    /** Fields in the section that held back the last Save or Complete; 0 before any attempt. */
    blocking: number
}

export interface EventFormOutlineState {
    /** The form's own id, the prefix of every anchor. */
    formId: string
    sections: EventFormOutlineSection[]
}

/** The id of a named section's heading. */
export const sectionAnchorId = (formId: string, sectionId: string) =>
    `${formId}-${sectionId}-heading`

/**
 * The form's sections in order, with what each holds now. The status, event date, categories and location sit above
 * the first section, so a field among them that held an attempt back counts toward it.
 */
export const outlineOf = ({
    formId,
    sections,
    outcome,
    values,
    validation,
}: {
    formId: string
    sections: StageForm['sections']
    outcome: Pick<RuleOutcome, 'hidden' | 'messages' | 'required'>
    values: Values
    validation?: Validation
}): EventFormOutlineState => {
    const blocking = new Map<string, number>()
    for (const { fieldId } of validation?.invalid ?? []) {
        const section =
            sections.find(({ fieldIds }) => fieldIds.includes(fieldId)) ??
            sections[0]
        if (section !== undefined) {
            blocking.set(section.id, (blocking.get(section.id) ?? 0) + 1)
        }
    }
    return {
        formId,
        sections: sections.map(({ id, name, fieldIds }) => {
            const shown = fieldIds.filter(
                (fieldId) => !outcome.hidden.has(fieldId)
            )
            const messages = shown.flatMap(
                (fieldId) => outcome.messages.get(fieldId) ?? []
            )
            const count = (kind: RuleMessage['kind']) =>
                messages.filter((message) => message.kind === kind).length
            return {
                id,
                name,
                anchorId: sectionAnchorId(formId, id),
                // A section with no fields shown has no heading to jump to.
                hidden: shown.length === 0,
                empty: fieldIds.length === 0,
                warnings: count('warning'),
                errors: count('error'),
                missing: shown.filter(
                    (fieldId) =>
                        outcome.required.has(fieldId) && !values[fieldId]
                ).length,
                blocking: blocking.get(id) ?? 0,
            }
        }),
    }
}

/** Whether two outlines say the same; one built afresh on every run is compared by content. */
export const sameOutline = (
    a: EventFormOutlineState,
    b: EventFormOutlineState
) => JSON.stringify(a) === JSON.stringify(b)
