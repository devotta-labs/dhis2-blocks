import i18n from '@dhis2/d2-i18n'
import { flushSync } from 'react-dom'
import { cn } from '@/components/dhis2/ui/cn'
import { jumpTo, OutlineLink, useCurrentAnchor } from '@/components/event-form'
import {
    currentForm,
    formCounts,
    outlineForms,
    placeCount,
} from '../lib/places'
import type { OutlineForm } from '../lib/places'
import { visitBadges } from './badges'
import { useVisitFormContext } from './context'
import { FormName } from './FormName'

/** One of the host's own places on the page, listed before or after the forms. */
export interface VisitFormOutlineEntry {
    id: string
    label: string
    /** The id of the element to jump to; it should be a heading. */
    targetId: string
    /** A short count or word shown beside the label, such as "1". */
    badge?: string
}

// Names are text, not HTML.
const AS_IS = { interpolation: { escapeValue: false } }

/** How many places the visit has to jump to, with `host` of the host's own: `VisitFormOutline` draws from one. */
export const useVisitFormPlaces = (host = 0): number => {
    const { formId, entries, outlines, unfolded } = useVisitFormContext()
    return placeCount(
        outlineForms({ formId, entries, outlines, unfolded }),
        host
    )
}

/**
 * The visit in page order: the host's `before` entries, each form by its heading with its named sections under it
 * (only its heading while folded, with its sections' counts summed beside it), then the host's `after` entries, as
 * links that jump there, marking the one in view; the name of the form it belongs to is in full colour, the others'
 * muted. Draws nothing with no place to jump to.
 *
 * `sections` says which forms list their sections: `all` (the default) every unfolded one; `current` only the form in
 * view (the first unfolded one before any is) and any with an error or something to fix, the others listing their
 * heading with their counts summed, as a folded form does.
 */
export const VisitFormOutline = ({
    before = [],
    after = [],
    sections = 'all',
    onJump,
    className,
}: {
    before?: readonly VisitFormOutlineEntry[]
    after?: readonly VisitFormOutlineEntry[]
    sections?: 'all' | 'current'
    /** Called after each jump, such as to close a sheet the outline sits in. */
    onJump?(): void
    className?: string
}) => {
    const { formId, entries, outlines, unfolded, openEntry } =
        useVisitFormContext()
    const forms = outlineForms({ formId, entries, outlines, unfolded })
    // What is on the page now, so folding a form changes what is followed.
    const current = useCurrentAnchor([
        ...before.map(({ targetId }) => targetId),
        ...forms.flatMap(({ titleId, shown }) => [
            titleId,
            ...shown.map(({ anchorId }) => anchorId),
        ]),
        ...after.map(({ targetId }) => targetId),
    ])
    if (placeCount(forms, before.length + after.length) === 0) return null
    const here = currentForm(forms, current)
    // The form the entry in view belongs to: its heading or one of its sections.
    const within = forms.find(
        ({ titleId, shown }) =>
            titleId === current ||
            shown.some(({ anchorId }) => anchorId === current)
    )?.entry.key
    // A form with something to fix keeps its sections listed, wherever the person is.
    const lists = (form: OutlineForm) =>
        sections === 'all' ||
        form.entry.key === here ||
        form.sections.some(({ errors, blocking }) => errors > 0 || blocking > 0)
    const jump = (targetId: string) => () => {
        jumpTo(targetId)
        onJump?.()
    }
    const host = ({ id, label, targetId, badge }: VisitFormOutlineEntry) => (
        <li key={id}>
            <OutlineLink
                targetId={targetId}
                current={current}
                badges={badge === undefined ? [] : [badge]}
                onJump={jump(targetId)}
            >
                {label}
            </OutlineLink>
        </li>
    )
    return (
        <nav
            aria-label={i18n.t('This visit')}
            data-slot="visit-form-outline"
            className={cn(
                'flex min-w-0 flex-col text-sm print:hidden',
                className
            )}
        >
            <ul className="m-0 flex list-none flex-col p-0">
                {before.map(host)}
                {forms.map((form) => {
                    const listed = lists(form)
                    return (
                        // Each form and its sections read as one group; the name of the one in view stands out.
                        <li
                            key={form.entry.key}
                            data-current={
                                form.entry.key === within ? '' : undefined
                            }
                            className="group/form not-first:mt-2"
                        >
                            <OutlineLink
                                targetId={form.titleId}
                                current={current}
                                badges={
                                    form.unfolded && listed
                                        ? []
                                        : visitBadges(formCounts(form))
                                }
                                onJump={() => {
                                    if (!form.unfolded) {
                                        // Unfolded and focused now, so that focus does not cut the jump's scroll short.
                                        flushSync(() =>
                                            openEntry(form.entry.key)
                                        )
                                    }
                                    jumpTo(form.titleId)
                                    onJump?.()
                                }}
                            >
                                {/* Named "<stage> · <programme>", the programme on a line of its own. */}
                                <span className="block font-medium text-dhis2-muted-foreground group-data-current/form:text-dhis2-foreground">
                                    <FormName name={form.entry.title} />
                                </span>{' '}
                                <span className="block text-xs text-dhis2-muted-foreground">
                                    <span className="sr-only">· </span>
                                    {form.entry.context}
                                </span>
                            </OutlineLink>
                            {!listed || form.shown.length === 0 ? null : (
                                <ul className="m-0 flex list-none flex-col p-0 ps-3">
                                    {form.shown.map((section) => (
                                        <li key={section.id}>
                                            <OutlineLink
                                                targetId={section.anchorId}
                                                current={current}
                                                badges={visitBadges(section)}
                                                onJump={jump(section.anchorId)}
                                            >
                                                {section.name}
                                            </OutlineLink>
                                        </li>
                                    ))}
                                </ul>
                            )}
                            {!listed || form.hidden.length === 0 ? null : (
                                <p className="m-0 ps-6 text-dhis2-muted-foreground [overflow-wrap:anywhere]">
                                    {i18n.t('{{sections}} hidden by rules', {
                                        ...AS_IS,
                                        sections: form.hidden
                                            .map(({ name }) => name)
                                            .join(', '),
                                    })}
                                </p>
                            )}
                        </li>
                    )
                })}
                {after.map(host)}
            </ul>
        </nav>
    )
}
