import i18n from '@dhis2/d2-i18n'
import { Badge } from '@/components/dhis2/ui/badge'
import { cn } from '@/components/dhis2/ui/cn'
import {
    jumpTo,
    useCurrentAnchor,
    useHeadingFocusMovesOn,
} from '../hooks/useCurrentAnchor'
import type { EventFormOutlineSection } from '../lib/outline'
import { useEventFormContext } from './context'

// Stage and section names are text, not HTML.
const AS_IS = { interpolation: { escapeValue: false } }

const badges = ({
    warnings,
    errors,
    missing,
    blocking,
}: EventFormOutlineSection) => {
    if (blocking > 0) {
        return [i18n.t('To fix')]
    }
    const flags = warnings + errors
    return [
        // Both keys are extractable; count also reaches i18next's plural rules.
        flags === 1 && i18n.t('{{count}} flag', { count: flags }),
        flags > 1 && i18n.t('{{count}} flags', { count: flags }),
        missing > 0 && i18n.t('{{count}} left', { count: missing }),
    ].filter((badge) => badge !== false)
}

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
    const hiddenByRules = named.filter(
        ({ id, hidden }) =>
            hidden &&
            form.sections.some(
                (section) => section.id === id && section.fieldIds.length > 0
            )
    )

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
                        <a
                            href={`#${section.anchorId}`}
                            aria-current={
                                section.anchorId === current
                                    ? 'location'
                                    : undefined
                            }
                            onClick={(event) => {
                                // A host's hash router would take the address as a route.
                                event.preventDefault()
                                jumpTo(section.anchorId)
                            }}
                            className={cn(
                                'relative flex min-h-8 flex-wrap items-center gap-x-2 gap-y-1 rounded-dhis2-md py-1 ps-3 pe-2 text-dhis2-foreground no-underline outline-none hover:bg-dhis2-accent hover:underline focus-visible:outline-2 focus-visible:outline-solid focus-visible:-outline-offset-2 focus-visible:outline-dhis2-ring',
                                'aria-[current=location]:font-medium aria-[current=location]:before:absolute aria-[current=location]:before:inset-y-1 aria-[current=location]:before:start-0 aria-[current=location]:before:w-1 aria-[current=location]:before:rounded-full aria-[current=location]:before:bg-dhis2-primary',
                                // Forced colours would flatten the bar into the background.
                                'forced-colors:aria-[current=location]:before:bg-[LinkText] forced-colors:aria-[current=location]:before:[forced-color-adjust:none]'
                            )}
                        >
                            <span className="min-w-0 [overflow-wrap:anywhere]">
                                {section.name}
                            </span>
                            {badges(section).map((badge) => (
                                <Badge key={badge} variant="outline">
                                    {badge}
                                </Badge>
                            ))}
                        </a>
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
