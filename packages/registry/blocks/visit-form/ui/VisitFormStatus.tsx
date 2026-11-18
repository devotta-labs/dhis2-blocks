import i18n from '@dhis2/d2-i18n'
import { useEffect, useState } from 'react'
import { announce } from '@/components/dhis2/ui/announcer'
import { useVisitFormContext } from './context'
import type { VisitHeld } from './context'

/**
 * How the visit stands, in one line: its forms, the rule flags across them, and the required fields still empty; after
 * a Save or Complete held back, how many fields to fix in place of the last. Each held-back Save or Complete announces
 * the line, even when it reads the same; edits change it without a word.
 */
export const VisitFormStatus = () => {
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
    const line = [
        forms === 1
            ? i18n.t('{{count}} form', { count: forms })
            : i18n.t('{{count}} forms', { count: forms }),
        [
            i18n.t('no flags'),
            i18n.t('{{count}} flag', { count: flags }),
            i18n.t('{{count}} flags', { count: flags }),
        ][Math.min(flags, 2)],
        last,
    ].join(' · ')

    // The attempt's own counts reach the outlines a render after it, from the forms' effects: the line is said then.
    const [waiting, setWaiting] = useState<VisitHeld>()
    useEffect(() => setWaiting(held), [held])
    useEffect(() => {
        if (waiting !== undefined) {
            announce(line)
            setWaiting(undefined)
        }
    }, [waiting, line])

    return <p className="m-0 text-sm text-dhis2-muted-foreground">{line}</p>
}
