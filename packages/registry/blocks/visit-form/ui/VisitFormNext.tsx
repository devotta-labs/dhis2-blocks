import i18n from '@dhis2/d2-i18n'
import { flushSync } from 'react-dom'
import { Button } from '@/components/dhis2/ui/button'
import { jumpTo } from '@/components/event-form'
import { MIN_PLACES, nextPlace, outlineForms, placeCount } from '../lib/places'
import { entryTitle, useVisitFormContext } from './context'

// Names are text, not HTML.
const AS_IS = { nsSeparator: '::', interpolation: { escapeValue: false } }

/**
 * One button to the first section, in page order, with something to fix after a held-back Save or Complete, else with
 * required fields left, named for it; a folded form unfolds on the way. Draws nothing when nothing is left, or when
 * the visit has fewer than three places to jump to.
 */
export const VisitFormNext = () => {
    const { formId, entries, outlines, unfolded, held, openEntry } =
        useVisitFormContext()
    const forms = outlineForms({ formId, entries, outlines, unfolded })
    const next = nextPlace(forms, held !== undefined)
    if (next === undefined || placeCount(forms) < MIN_PLACES) {
        return null
    }
    const { form, section } = next
    const place =
        section.name === undefined
            ? entryTitle(form.entry)
            : `${section.name} · ${form.entry.title}`
    return (
        <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={() => {
                if (
                    form.unfolded &&
                    section.name !== undefined &&
                    !section.hidden
                ) {
                    jumpTo(section.anchorId)
                    return
                }
                if (!form.unfolded) {
                    // Unfolded and focused now, so that focus does not cut the jump's scroll short.
                    flushSync(() => openEntry(form.entry.key))
                }
                jumpTo(form.titleId)
            }}
        >
            {i18n.t('Next: {{place}}', { ...AS_IS, place })}
        </Button>
    )
}
