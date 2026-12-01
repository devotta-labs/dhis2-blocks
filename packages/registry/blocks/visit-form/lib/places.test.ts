import type {
    EventFormOutlineSection,
    EventFormOutlineState,
} from '@/components/event-form'
import type { VisitEntry } from '../source/types'
import {
    currentForm,
    formCounts,
    nextPlace,
    outlineForms,
    placeCount,
} from './places'

const entry = (key: string): VisitEntry => ({
    key,
    title: `Stage ${key}`,
    context: 'Programme',
    programId: 'prog',
    programStageId: `stage-${key}`,
    trackedEntityId: 'person',
    orgUnitId: 'clinic',
    saved: false,
    open: true,
})

const section = (
    id: string,
    over: Partial<EventFormOutlineSection> = {}
): EventFormOutlineSection => ({
    id,
    name: id,
    anchorId: `${id}-heading`,
    hidden: false,
    empty: false,
    warnings: 0,
    errors: 0,
    missing: 0,
    blocking: 0,
    ...over,
})

const outline = (
    key: string,
    sections: EventFormOutlineSection[]
): [string, EventFormOutlineState] => [key, { formId: key, sections }]

const forms = (
    outlines: [string, EventFormOutlineState][],
    unfolded: string[]
) =>
    outlineForms({
        formId: 'visit',
        entries: outlines.map(([key]) => entry(key)),
        outlines: new Map(outlines),
        unfolded: new Set(unfolded),
    })

describe('outlineForms', () => {
    it('lists an unfolded form’s named sections, shown and hidden by rules, and none of a folded one’s', () => {
        const [a, b] = forms(
            [
                outline('a', [
                    section('top', { name: undefined }),
                    section('measure'),
                    section('remarks', { hidden: true }),
                    section('referral', { hidden: true, empty: true }),
                ]),
                outline('b', [section('other')]),
            ],
            ['a']
        )
        expect(a?.titleId).toBe('visit-a-title')
        expect(a?.unfolded).toBe(true)
        expect(a?.shown.map(({ id }) => id)).toEqual(['measure'])
        expect(a?.hidden.map(({ id }) => id)).toEqual(['remarks'])
        expect(a?.sections).toHaveLength(4)
        expect(b?.unfolded).toBe(false)
        expect(b?.shown).toEqual([])
        expect(b?.hidden).toEqual([])
        expect(b?.sections.map(({ id }) => id)).toEqual(['other'])
    })
})

describe('placeCount', () => {
    it('counts each form’s heading and each shown section, plus the host’s', () => {
        const listed = forms(
            [
                outline('a', [section('one'), section('two')]),
                outline('b', [section('three')]),
            ],
            ['a']
        )
        expect(placeCount(listed)).toBe(4)
        expect(placeCount(listed, 2)).toBe(6)
    })

    it('counts a folded form as its heading alone', () => {
        const listed = forms(
            [outline('a', [section('one'), section('two')])],
            []
        )
        expect(placeCount(listed)).toBe(1)
        expect(placeCount([], 1)).toBe(1)
    })
})

describe('formCounts', () => {
    it('sums every section’s counts, folded or not', () => {
        const [folded] = forms(
            [
                outline('a', [
                    section('one', { warnings: 1, missing: 2 }),
                    section('two', {
                        hidden: true,
                        errors: 1,
                        missing: 3,
                        blocking: 1,
                    }),
                ]),
            ],
            []
        )
        expect(folded && formCounts(folded)).toEqual({
            warnings: 1,
            errors: 1,
            missing: 5,
            blocking: 1,
        })
    })
})

describe('currentForm', () => {
    const listed = forms(
        [
            outline('a', [section('one')]),
            outline('b', [section('two')]),
            outline('c', [section('three')]),
        ],
        ['b', 'c']
    )

    it('is the form whose heading or shown section is current', () => {
        expect(currentForm(listed, 'visit-c-title')).toBe('c')
        expect(currentForm(listed, 'two-heading')).toBe('b')
        expect(currentForm(listed, 'three-heading')).toBe('c')
        // A folded form's heading is on the page too.
        expect(currentForm(listed, 'visit-a-title')).toBe('a')
    })

    it('is the first unfolded form when nothing in a form is current', () => {
        expect(currentForm(listed, undefined)).toBe('b')
        expect(currentForm(listed, 'host-due')).toBe('b')
        // A folded form's section is not on the page.
        expect(currentForm(listed, 'one-heading')).toBe('b')
    })

    it('is none while every form is folded', () => {
        const folded = forms([outline('a', [section('one')])], [])
        expect(currentForm(folded, undefined)).toBeUndefined()
        expect(currentForm([], 'visit-a-title')).toBeUndefined()
    })
})

describe('nextPlace', () => {
    const listed = forms(
        [
            outline('a', [section('one'), section('two', { blocking: 1 })]),
            outline('b', [section('three', { missing: 2 })]),
        ],
        ['a']
    )

    it('is the first section with required fields left', () => {
        const next = nextPlace(listed, false)
        expect(next?.form.entry.key).toBe('b')
        expect(next?.section.id).toBe('three')
    })

    it('is the first section to fix after a held-back attempt', () => {
        const next = nextPlace(listed, true)
        expect(next?.form.entry.key).toBe('a')
        expect(next?.section.id).toBe('two')
    })

    it('falls back to required fields left when nothing held back blocks a section', () => {
        const unblocked = forms(
            [outline('a', [section('one'), section('two', { missing: 1 })])],
            ['a']
        )
        expect(nextPlace(unblocked, true)?.section.id).toBe('two')
    })

    it('is none when nothing is left', () => {
        expect(
            nextPlace(forms([outline('a', [section('one')])], ['a']), true)
        ).toBeUndefined()
    })
})
