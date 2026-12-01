import type {
    EventFormOutlineSection,
    EventFormOutlineState,
} from '@/components/event-form'
import type { VisitEntry } from '../source/types'

/** With fewer places than this, the visit is short enough to see whole: Next draws nothing. */
export const MIN_PLACES = 3

/** One form as the outline lists it. */
export interface OutlineForm {
    entry: VisitEntry
    titleId: string
    unfolded: boolean
    /** The named sections on the page to jump to; none while folded. */
    shown: EventFormOutlineSection[]
    /** The named sections the rules hide (not the empty ones); none while folded. */
    hidden: EventFormOutlineSection[]
    /** Every section's counts, folded or not. */
    sections: readonly EventFormOutlineSection[]
}

/** Each form in page order, with its sections as the outline lists them. */
export const outlineForms = ({
    formId,
    entries,
    outlines,
    unfolded,
}: {
    formId: string
    entries: readonly VisitEntry[]
    outlines: ReadonlyMap<string, EventFormOutlineState>
    unfolded: ReadonlySet<string>
}): OutlineForm[] =>
    entries.map((entry) => {
        const sections = outlines.get(entry.key)?.sections ?? []
        const isUnfolded = unfolded.has(entry.key)
        // A folded form's sections are not on the page to jump to.
        const named = isUnfolded
            ? sections.filter(({ name }) => name !== undefined)
            : []
        return {
            entry,
            titleId: `${formId}-${entry.key}-title`,
            unfolded: isUnfolded,
            shown: named.filter(({ hidden }) => !hidden),
            // A section with no fields at all is hidden too, but by no rule.
            hidden: named.filter(({ hidden, empty }) => hidden && !empty),
            sections,
        }
    })

/** The places to jump to: each form's heading and each shown section, plus the host's. */
export const placeCount = (forms: readonly OutlineForm[], host = 0): number =>
    forms.reduce((total, { shown }) => total + 1 + shown.length, host)

/** A form's counts as one: the sums of its sections'. */
export const formCounts = ({
    sections,
}: Pick<OutlineForm, 'sections'>): {
    warnings: number
    errors: number
    missing: number
    blocking: number
} =>
    sections.reduce(
        (total, section) => ({
            warnings: total.warnings + section.warnings,
            errors: total.errors + section.errors,
            missing: total.missing + section.missing,
            blocking: total.blocking + section.blocking,
        }),
        { warnings: 0, errors: 0, missing: 0, blocking: 0 }
    )

/**
 * The key of the form `current` is in: the form whose heading or one of whose shown sections it is, else the first
 * unfolded form, so one form is current before anything is scrolled past; none while every form is folded.
 */
export const currentForm = (
    forms: readonly OutlineForm[],
    current: string | undefined
): string | undefined =>
    (
        forms.find(
            ({ titleId, shown }) =>
                titleId === current ||
                shown.some(({ anchorId }) => anchorId === current)
        ) ?? forms.find(({ unfolded }) => unfolded)
    )?.entry.key

/** The first place with something to fix after a held-back attempt (when any section blocks), else with required fields left. */
export const nextPlace = (
    forms: readonly OutlineForm[],
    held: boolean
): { form: OutlineForm; section: EventFormOutlineSection } | undefined => {
    const want =
        held &&
        forms.some((form) => form.sections.some(({ blocking }) => blocking > 0))
            ? 'blocking'
            : 'missing'
    for (const form of forms) {
        const section = form.sections.find((each) => each[want] > 0)
        if (section !== undefined) {
            return { form, section }
        }
    }
    return undefined
}
