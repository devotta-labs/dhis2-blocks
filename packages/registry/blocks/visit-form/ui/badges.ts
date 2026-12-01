import { outlineBadges } from '@/components/event-form'
import type { EventFormOutlineSection } from '@/components/event-form'

/**
 * A form's or section's badges in the visit: its rule flags, or `To fix` after a held-back Save or Complete. Required
 * fields left are not counted, so that a form does not read as done once its required fields are.
 */
export const visitBadges = (
    counts: Pick<
        EventFormOutlineSection,
        'warnings' | 'errors' | 'missing' | 'blocking'
    >
): string[] => outlineBadges({ ...counts, missing: 0 })
