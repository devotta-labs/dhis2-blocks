import i18n from '@dhis2/d2-i18n'
import { cn } from '@/components/dhis2/ui/cn'
import {
    useCurrentAnchor,
    useHeadingFocusMovesOn,
} from '../hooks/useCurrentAnchor'
import { useEventFormContext } from './context'
import { OutlineLink, outlineBadges } from './OutlineLink'

// Stage and section names are text, not HTML.
const AS_IS = { interpolation: { escapeValue: false } }

/**
 * The form's named sections as links to their headings, marking the one in view, each with what is left in it, and
 * naming those the rules hide. Nothing for a stage without named sections.
 */
export const EventFormOutline = ({ className }: { className?: string }) => {
    const { outline, form } = useEventFormContext()
    const named = outline.sections.filter(({ name }) => name !== undefined)
    const shown = named.filter(({ hidden }) => !hidden)
    const current = useCurrentAnchor(shown.map(({ anchorId }) => anchorId))
    // A section with no fields at all is hidden too, but by no rule.
    const hiddenByRules = named.filter(({ hidden, empty }) => hidden && !empty)

    // Before the form's own move to the next field, as a part's effects run before the form's.
    useHeadingFocusMovesOn(named.map(({ anchorId }) => anchorId))

    if (named.length === 0) {
        return null
    }
    return (
        <nav
            aria-label={i18n.t('Sections of {{stage}}', {
                ...AS_IS,
                stage: form.name,
            })}
            className={cn('flex min-w-0 flex-col gap-2 text-sm', className)}
        >
            <ul className="m-0 flex list-none flex-col p-0">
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
            {hiddenByRules.length === 0 ? null : (
                <p className="m-0 ps-3 text-dhis2-muted-foreground [overflow-wrap:anywhere]">
                    {i18n.t('{{sections}} hidden by rules', {
                        ...AS_IS,
                        sections: hiddenByRules
                            .map(({ name }) => name)
                            .join(', '),
                    })}
                </p>
            )}
        </nav>
    )
}
