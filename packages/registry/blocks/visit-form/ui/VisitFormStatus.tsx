import i18n from '@dhis2/d2-i18n'
import { useEffect, useState } from 'react'
import { announce } from '@/components/dhis2/ui/announcer'
import { useVisitFormContext } from './context'
import type { VisitHeld } from './context'

/**
 * How the visit stands, in one line: its forms, the rule flags across them, and the required fields still empty; after
 * a Save or Complete held back, how many fields to fix in place of the last. With one form it leaves out the count of
 * forms, and the flags and the fields while there are none; empty with nothing to say, or no form.
 */
const useVisitLine = (): string => {
    const { entries, outlines, held } = useVisitFormContext()
    // A hidden section counts no flags and no fields left, but can hold what blocked above the form's first section.
    const sections = entries.flatMap(
        ({ key }) => outlines.get(key)?.sections ?? []
    )
    const sum = (count: (section: (typeof sections)[number]) => number) =>
        sections.reduce((total, section) => total + count(section), 0)
    const forms = entries.length
    const flags = sum(({ warnings, errors }) => warnings + errors)
    const left = sum(({ missing }) => missing)
    const toFix = sum(({ blocking }) => blocking)

    // Both keys of each count are extractable; count also reaches i18next's plural rules.
    let last
    if (held !== undefined) {
        // A part, or a rule on the form as a whole, can hold the attempt back with no field to point at.
        last =
            toFix === 0
                ? i18n.t('something to fix')
                : i18n.t('{{count}} to fix', { count: toFix })
    } else {
        last =
            left === 0
                ? i18n.t('nothing missing')
                : i18n.t('{{count}} required left', { count: left })
    }
    const flagged = [
        i18n.t('no flags'),
        i18n.t('{{count}} flag', { count: flags }),
        i18n.t('{{count}} flags', { count: flags }),
    ][Math.min(flags, 2)]
    let segments: (string | undefined)[] = []
    if (forms === 1) {
        // One form needs no count, and says only what there is to say.
        segments = [
            flags > 0 ? flagged : undefined,
            held !== undefined || left > 0 ? last : undefined,
        ]
    } else if (forms > 1) {
        segments = [i18n.t('{{count}} forms', { count: forms }), flagged, last]
    }
    return segments.filter((segment) => segment !== undefined).join(' · ')
}

/**
 * Announces the visit's line on each held-back Save or Complete, even when it reads the same; edits change it without a
 * word. Used by `VisitFormActions`, so the line is said whether or not `VisitFormStatus` draws it.
 */
export const useAnnounceHeld = () => {
    const { held } = useVisitFormContext()
    const line = useVisitLine()
    // The attempt's own counts reach the outlines a render after it, from the forms' effects: the line is said then.
    const [waiting, setWaiting] = useState<VisitHeld>()
    useEffect(() => setWaiting(held), [held])
    useEffect(() => {
        if (waiting !== undefined) {
            if (line !== '') {
                announce(line)
            }
            setWaiting(undefined)
        }
    }, [waiting, line])
}

/** The visit's line, drawn; nothing with nothing to say. */
export const VisitFormStatus = () => {
    const line = useVisitLine()
    return line === '' ? null : (
        <p className="m-0 text-sm text-dhis2-muted-foreground">{line}</p>
    )
}
