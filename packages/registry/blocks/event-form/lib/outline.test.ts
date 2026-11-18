import { emptyEffects, overlay } from '@/components/program-rules'
import type {
    RuleEffects,
    RuleMessage,
    RuleOutcome,
} from '@/components/program-rules'
import { by, CHILD_VISIT_GROUPS, childVisitForm } from '../test/forms'
import type { ChildVisitVariant } from '../test/childVisit'
import type { Values } from './metadata'
import { outlineOf, sameOutline, sectionAnchorId } from './outline'
import { validate } from './validate'
import type { Validation } from './validate'

const RULE = by('Rule')
const message = (kind: RuleMessage['kind'], text: string): RuleMessage => ({
    kind,
    text,
    by: RULE,
})

const outlineWith = ({
    entered = { labWeight01: '12' },
    changes = {},
    variant,
    validation,
    adjust = (outcome) => outcome,
}: {
    entered?: Values
    changes?: Partial<RuleEffects>
    variant?: ChildVisitVariant
    validation?: (outcome: RuleOutcome) => Validation
    adjust?: (outcome: RuleOutcome) => RuleOutcome
}) => {
    const form = childVisitForm(variant)
    const outcome = adjust(
        overlay(
            entered,
            { ...emptyEffects(), ...changes },
            form,
            CHILD_VISIT_GROUPS
        )
    )
    return outlineOf({
        formId: 'form1',
        sections: form.sections,
        outcome,
        values: outcome.effective,
        validation: validation?.(outcome),
    })
}

const bySection = (
    outline: ReturnType<typeof outlineOf>,
    key: 'hidden' | 'warnings' | 'errors' | 'missing' | 'blocking'
) =>
    Object.fromEntries(
        outline.sections.map((section) => [section.name, section[key]])
    )

describe('outlineOf', () => {
    it('a section the rules hide is hidden and keeps its place', () => {
        const outline = outlineWith({
            changes: { hiddenSections: new Map([['labSecPatnt', [RULE]]]) },
        })
        expect(outline.sections.map(({ id }) => id)).toEqual([
            'labSecMeas1',
            'labSecPatnt',
            'labSecAsses',
            'labSecFollw',
        ])
        expect(bySection(outline, 'hidden')).toEqual({
            Measurements: false,
            Patient: true,
            Assessment: false,
            'Follow-up': false,
        })
        expect(outline.sections[1].anchorId).toBe(
            sectionAnchorId('form1', 'labSecPatnt')
        )
        expect(sectionAnchorId('form1', 'labSecPatnt')).toBe(
            'form1-labSecPatnt-heading'
        )
    })

    it('messages count per section', () => {
        const outline = outlineWith({
            changes: {
                messages: new Map([
                    ['labSexCode1', [message('warning', 'Check')]],
                    [
                        'labPregnant',
                        [message('error', 'No'), message('error', 'Never')],
                    ],
                ]),
            },
        })
        expect(bySection(outline, 'warnings')).toEqual({
            Measurements: 0,
            Patient: 1,
            Assessment: 0,
            'Follow-up': 0,
        })
        expect(bySection(outline, 'errors')).toEqual({
            Measurements: 0,
            Patient: 2,
            Assessment: 0,
            'Follow-up': 0,
        })
    })

    it('missing counts empty required fields, including rule-required', () => {
        const empty = outlineWith({
            entered: {},
            changes: { mandatoryFields: new Map([['labMalaria1', [RULE]]]) },
        })
        expect(bySection(empty, 'missing')).toEqual({
            Measurements: 1,
            Patient: 0,
            Assessment: 1,
            'Follow-up': 0,
        })
        const filled = outlineWith({
            entered: { labWeight01: '12', labMalaria1: 'NEG' },
            changes: { mandatoryFields: new Map([['labMalaria1', [RULE]]]) },
        })
        expect(bySection(filled, 'missing')).toEqual({
            Measurements: 0,
            Patient: 0,
            Assessment: 0,
            'Follow-up': 0,
        })
        // The rules never hide a required field; an outcome that did still counts only what is shown.
        const hidden = outlineWith({
            changes: { hiddenSections: new Map([['labSecFollw', [RULE]]]) },
            adjust: (outcome) => ({
                ...outcome,
                required: new Set([...outcome.required, 'labFollowUp']),
            }),
        })
        expect(bySection(hidden, 'missing')['Follow-up']).toBe(0)
    })

    it('blocking is 0 before an attempt and counts held-back fields after', () => {
        const form = childVisitForm()
        const attempt = (outcome: RuleOutcome) =>
            validate(
                {
                    form,
                    outcome,
                    problems: new Map(),
                    eventDate: '2026-11-02',
                    status: 'ACTIVE',
                    categories: {},
                    orgUnits: new Set(),
                    calendar: 'iso8601',
                },
                'save'
            )
        expect(bySection(outlineWith({ entered: {} }), 'blocking')).toEqual({
            Measurements: 0,
            Patient: 0,
            Assessment: 0,
            'Follow-up': 0,
        })
        expect(
            bySection(
                outlineWith({ entered: {}, validation: attempt }),
                'blocking'
            )
        ).toEqual({
            Measurements: 1,
            Patient: 0,
            Assessment: 0,
            'Follow-up': 0,
        })
    })

    it("fields above the first section count toward the first section's blocking", () => {
        const outline = outlineWith({
            variant: { categories: true },
            validation: () => ({
                invalid: [{ fieldId: 'labCatOutr1', text: 'Required' }],
                formErrors: [],
                warningsOnComplete: [],
            }),
        })
        expect(bySection(outline, 'blocking')).toEqual({
            Measurements: 1,
            Patient: 0,
            Assessment: 0,
            'Follow-up': 0,
        })
    })

    it('the unnamed section has no name', () => {
        const outline = outlineWith({ variant: { sections: false } })
        expect(outline.sections).toHaveLength(1)
        expect(outline.sections[0].name).toBeUndefined()
    })

    it('a named section with no fields is hidden and empty; one the rules hide is not empty', () => {
        const outline = outlineOf({
            formId: 'form1',
            sections: [{ id: 'labSecEmpty', name: 'Empty', fieldIds: [] }],
            outcome: {
                hidden: new Map(),
                messages: new Map(),
                required: new Set(),
            },
            values: {},
        })
        expect(outline.sections[0].hidden).toBe(true)
        expect(outline.sections[0].empty).toBe(true)
        const hidden = outlineWith({
            changes: { hiddenSections: new Map([['labSecPatnt', [RULE]]]) },
        })
        expect(
            hidden.sections.map(({ hidden, empty }) => ({ hidden, empty }))[1]
        ).toEqual({ hidden: true, empty: false })
    })
})

describe('sameOutline', () => {
    it('is true for equal outlines built twice, false when one count differs', () => {
        expect(sameOutline(outlineWith({}), outlineWith({}))).toBe(true)
        expect(sameOutline(outlineWith({}), outlineWith({ entered: {} }))).toBe(
            false
        )
    })
})
