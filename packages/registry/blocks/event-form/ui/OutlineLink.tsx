import i18n from '@dhis2/d2-i18n'
import type { ReactNode } from 'react'
import { Badge } from '@/components/dhis2/ui/badge'
import { cn } from '@/components/dhis2/ui/cn'
import { jumpTo } from '../hooks/useCurrentAnchor'
import type { EventFormOutlineSection } from '../lib/outline'

/** What an outline says beside a section: `To fix` after an attempt it held back, else its flags and fields left. */
export const outlineBadges = ({
    warnings,
    errors,
    missing,
    blocking,
}: Pick<
    EventFormOutlineSection,
    'warnings' | 'errors' | 'missing' | 'blocking'
>): string[] => {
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
 * An outline's link to the element with `targetId`, `aria-current="location"` when it is `current`, with its badges.
 * Pressing it calls `onJump`, by default `jumpTo(targetId)`.
 */
export const OutlineLink = ({
    targetId,
    current,
    badges = [],
    onJump = () => jumpTo(targetId),
    children,
}: {
    targetId: string
    current: string | undefined
    badges?: readonly string[]
    onJump?(): void
    children: ReactNode
}) => (
    <a
        href={`#${targetId}`}
        aria-current={targetId === current ? 'location' : undefined}
        onClick={(event) => {
            // A host's hash router would take the address as a route.
            event.preventDefault()
            onJump()
        }}
        className={cn(
            'relative flex min-h-8 flex-wrap items-center gap-x-2 gap-y-1 rounded-dhis2-md py-1 ps-3 pe-2 text-dhis2-foreground no-underline outline-none hover:bg-dhis2-accent hover:underline focus-visible:outline-2 focus-visible:outline-solid focus-visible:-outline-offset-2 focus-visible:outline-dhis2-ring',
            'aria-[current=location]:font-medium aria-[current=location]:before:absolute aria-[current=location]:before:inset-y-1 aria-[current=location]:before:start-0 aria-[current=location]:before:w-1 aria-[current=location]:before:rounded-full aria-[current=location]:before:bg-dhis2-primary',
            // Forced colours would flatten the bar into the background.
            'forced-colors:aria-[current=location]:before:bg-[LinkText] forced-colors:aria-[current=location]:before:[forced-color-adjust:none]'
        )}
    >
        <span className="min-w-0 [overflow-wrap:anywhere]">{children}</span>
        {badges.map((badge) => (
            <Badge key={badge} variant="outline">
                {badge}
            </Badge>
        ))}
    </a>
)
