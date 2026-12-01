import i18n from '@dhis2/d2-i18n'
import { useEffect, useState } from 'react'
import { announce } from '@/components/dhis2/ui/announcer'
import { useVisitFormContext } from './context'
import type { VisitHeld } from './context'

const useVisitLine = () => {
    const { entries, outlines, held } = useVisitFormContext()
    const sections = entries.flatMap(
        ({ key }) => outlines.get(key)?.sections ?? []
    )
    const sum = (count: (section: (typeof sections)[number]) => number) =>
        sections.reduce((total, section) => total + count(section), 0)
    const forms = entries.length
    const flags = sum(({ warnings, errors }) => warnings + errors)
    const left = sum(({ missing }) => missing)
    const toFix = sum(({ blocking }) => blocking)

    let last
    if (held !== undefined) {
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
