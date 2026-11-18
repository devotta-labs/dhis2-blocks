import i18n from '@dhis2/d2-i18n'
import { flushSync } from 'react-dom'
import { cn } from '@/components/dhis2/ui/cn'
import {
    jumpTo,
    OutlineLink,
    outlineBadges,
    useCurrentAnchor,
} from '@/components/event-form'
import { entryTitle, useVisitFormContext } from './context'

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

/**
 * The visit in page order: the host's `before` entries, each form by its heading with its named sections under it
 * (only its heading while folded), then the host's `after` entries, as links that jump there, marking the one in view.
 */
export const VisitFormOutline = ({
    before = [],
    after = [],
    className,
}: {
    before?: readonly VisitFormOutlineEntry[]
    after?: readonly VisitFormOutlineEntry[]
    className?: string
}) => {
    const { formId, entries, outlines, unfolded, openEntry } =
        useVisitFormContext()
    const forms = entries.map((entry) => {
        // A folded form's sections are not on the page to jump to.
        const named = unfolded.has(entry.key)
            ? (outlines.get(entry.key)?.sections ?? []).filter(
                  ({ name }) => name !== undefined
              )
            : []
        return {
            entry,
            titleId: `${formId}-${entry.key}-title`,
            shown: named.filter(({ hidden }) => !hidden),
            // A section with no fields at all is hidden too, but by no rule.
            hidden: named.filter(({ hidden, empty }) => hidden && !empty),
        }
    })
    // What is on the page now, so folding a form changes what is followed.
    const current = useCurrentAnchor([
        ...before.map(({ targetId }) => targetId),
        ...forms.flatMap(({ titleId, shown }) => [
            titleId,
            ...shown.map(({ anchorId }) => anchorId),
        ]),
        ...after.map(({ targetId }) => targetId),
    ])
    const host = ({ id, label, targetId, badge }: VisitFormOutlineEntry) => (
        <li key={id}>
            <OutlineLink
                targetId={targetId}
                current={current}
                badges={badge === undefined ? [] : [badge]}
            >
                {label}
            </OutlineLink>
        </li>
    )
    return (
        <nav
            aria-label={i18n.t('This visit')}
            className={cn('flex min-w-0 flex-col text-sm', className)}
        >
            <ul className="m-0 flex list-none flex-col p-0">
                {before.map(host)}
                {forms.map(({ entry, titleId, shown, hidden }) => (
                    <li key={entry.key}>
                        <OutlineLink
                            targetId={titleId}
                            current={current}
                            onJump={() => {
                                if (!unfolded.has(entry.key)) {
                                    // Unfolded and focused now, so that focus does not cut the jump's scroll short.
                                    flushSync(() => openEntry(entry.key))
                                }
                                jumpTo(titleId)
                            }}
                        >
                            {entryTitle(entry)}
                        </OutlineLink>
                        {shown.length === 0 ? null : (
                            <ul className="m-0 flex list-none flex-col p-0 ps-3">
                                {shown.map((section) => (
                                    <li key={section.id}>
                                        <OutlineLink
                                            targetId={section.anchorId}
                                            current={current}
                                            badges={outlineBadges(section)}
                                        >
                                            {section.name}
                                        </OutlineLink>
                                    </li>
                                ))}
                            </ul>
                        )}
                        {hidden.length === 0 ? null : (
                            <p className="m-0 ps-6 text-dhis2-muted-foreground [overflow-wrap:anywhere]">
                                {i18n.t('{{sections}} hidden by rules', {
                                    ...AS_IS,
                                    sections: hidden
                                        .map(({ name }) => name)
                                        .join(', '),
                                })}
                            </p>
                        )}
                    </li>
                ))}
                {after.map(host)}
            </ul>
        </nav>
    )
}
