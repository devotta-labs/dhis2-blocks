import i18n from '@dhis2/d2-i18n'
import { useCallback, useEffect, useId, useRef, useState } from 'react'
import { announce } from '@/components/dhis2/ui/announcer'
import type {
    EventFormController,
    EventFormOutlineState,
} from '@/components/event-form'
import type { VisitAskProblem, VisitSession } from '../source/types'
import { createValueStore, toggled, useContributions } from './contributions'
import { useUnfolded } from './unfolded'
import { askFieldId, entryTitle } from './context'
import type { VisitFormValue, VisitHeld, VisitProblem } from './context'
import type { VisitFormProps } from './VisitForm'

// Labels and DHIS2's texts are shown as written, not HTML-escaped.
const AS_IS = { nsSeparator: '::', interpolation: { escapeValue: false } }

const UNBOUND = { ok: false, reason: 'unbound' } as const

export const useVisitForm = (
    {
        date,
        onDateChange,
        history,
        formNote,
        onSaved,
        onDirtyChange,
        onCancel,
    }: VisitFormProps,
    session: VisitSession
): VisitFormValue => {
    const { entries, addable, asks, settings, reads } = session
    const formId = useId()
    const [adding, setAdding] = useState(session.entries.length === 0)
    const [focus, setFocus] = useState<{ key: string; seq: number }>()
    const focusKey = focus?.key
    const setFocusKey = (key: string) =>
        setFocus((current) => ({ key, seq: (current?.seq ?? 0) + 1 }))
    const [dirtyKeys, setDirtyKeys] = useState<ReadonlySet<string>>(new Set())
    const [problem, setProblem] = useState<VisitProblem>()
    const [held, setHeld] = useState<VisitHeld>()
    const [busy, setBusy] = useState<'save' | 'complete'>()
    const [said, setSaid] = useState<'saved' | 'nothing'>()
    const [confirming, setConfirming] = useState<readonly string[]>()
    const [outlines, setOutlines] = useState<
        ReadonlyMap<string, EventFormOutlineState>
    >(new Map())
    const controllers = useRef(new Map<string, EventFormController>())
    const sending = useRef(false)
    const { parts, partsDirty, contribute, markPartDirty } = useContributions()
    const [values] = useState(createValueStore)
    const unfolded = useUnfolded()
    const [printing, setPrinting] = useState<'record' | 'blank'>()
    // The days the person gave forms, by entry key.
    const [ownDates, setOwnDates] = useState<ReadonlyMap<string, string>>(
        new Map()
    )
    const dateOf = ({
        key,
        occurredAt,
    }: {
        key: string
        occurredAt?: string
    }) => ownDates.get(key) ?? occurredAt ?? date
    const setEntryDate = (key: string, day: string) => {
        const entry = entries.find((each) => each.key === key)
        if (entry === undefined) return
        // A saved form sends its new day once its form is open.
        if (!entry.open) {
            session.open(key)
        }
        setOwnDates((current) => {
            const next = new Map(current)
            if (day === (entry.occurredAt ?? date)) {
                next.delete(key)
            } else {
                next.set(key, day)
            }
            return next
        })
    }

    const add = (id: string) => {
        const key = session.add(id)
        if (key !== undefined) {
            setAdding(false)
            setFocusKey(key)
        }
    }

    const addScheduled = (eventId: string) => {
        const added = session.addScheduled(eventId)
        if (added !== undefined) {
            if (added.added) {
                setAdding(false)
            }
            setFocusKey(added.key)
        }
        return added !== undefined
    }

    const addStage = (programStageId: string) => {
        const added = session.addStage(programStageId)
        if (added !== undefined) {
            if (added.added) {
                setAdding(false)
            }
            setFocusKey(added.key)
        }
    }

    const remove = (key: string) => {
        session.remove(key)
        setOwnDates((current) => {
            const next = new Map(current)
            next.delete(key)
            return next
        })
        // The attempt it held back is gone with it; the line counts again.
        setHeld(undefined)
        values.set(key)
        setOutlines((current) => {
            const next = new Map(current)
            next.delete(key)
            return next
        })
        // The button that had focus is gone with its form.
        ;(
            document.getElementById(`${formId}-add`) ??
            document.getElementById(`${formId}-save`)
        )?.focus()
    }

    const openEntry = (key: string) => {
        session.open(key)
        setFocusKey(key)
    }

    const bind = useCallback((key: string, controller: EventFormController) => {
        controllers.current.set(key, controller)
        return () => {
            if (controllers.current.get(key) === controller) {
                controllers.current.delete(key)
            }
        }
    }, [])

    const setOutline = useCallback(
        (key: string, outline: EventFormOutlineState) =>
            setOutlines((current) => new Map(current).set(key, outline)),
        []
    )

    const setFormDirty = useCallback(
        (key: string, dirty: boolean) =>
            setDirtyKeys((keys) => toggled(keys, key, dirty)),
        []
    )

    const dirty =
        partsDirty ||
        entries.some(({ key, saved: held }) => !held || dirtyKeys.has(key))
    const reportedDirty = useRef(false)
    useEffect(() => {
        if (dirty !== reportedDirty.current) {
            reportedDirty.current = dirty
            onDirtyChange?.(dirty)
        }
    }, [dirty, onDirtyChange])

    /** Focus on what blocks a form: a field its ask lacks, else the form's first field in error, else its heading. */
    const focusIn = (
        key: string,
        lacking: readonly VisitAskProblem[],
        kind: VisitProblem['kind']
    ) => {
        if (!entries.some((each) => each.key === key)) {
            return
        }
        const ask = asks.find(({ entryKeys }) => entryKeys.includes(key))
        const lack = ask && lacking.find(({ askId }) => askId === ask.id)
        if (ask !== undefined && lack !== undefined) {
            document
                .getElementById(askFieldId(formId, ask.id, lack.fieldId))
                ?.focus()
            return
        }
        const before = document.activeElement
        if (kind === 'blocked') {
            controllers.current.get(key)?.focusFirstError()
        }
        if (document.activeElement === before) {
            document.getElementById(`${formId}-${key}-title`)?.focus()
        }
    }

    const print = (mode: 'record' | 'blank') => {
        for (const { key, open } of entries) {
            if (!open) {
                session.open(key)
            }
        }
        setPrinting(mode)
    }

    // A form reports its outline once it has loaded: then every form can print.
    const printReady =
        printing !== undefined &&
        entries.every(({ key, open }) => open && outlines.has(key))
    useEffect(() => {
        if (!printReady) {
            return undefined
        }
        const done = () => setPrinting(undefined)
        window.addEventListener('afterprint', done, { once: true })
        window.print()
        return () => window.removeEventListener('afterprint', done)
    }, [printReady, printing])

    const run = async (status: 'COMPLETED' | undefined, confirmed: boolean) => {
        if (sending.current) {
            return
        }
        const attempt = status === undefined ? 'save' : 'complete'
        setSaid(undefined)
        setProblem(undefined)
        setHeld(undefined)
        const lacking = session.begin()
        // Every shown form checks itself, so each says what blocks it; collapsed ones hold nothing new.
        const collected = entries
            .filter(({ open }) => open)
            .map((entry) => ({
                entry,
                result:
                    controllers.current.get(entry.key)?.collect(status) ??
                    UNBOUND,
            }))
        // Then every part, in the order they joined: each says what blocks it.
        const contributed = [...parts.current.values()].map(({ current }) => ({
            part: current,
            result: current.collect(status ?? 'ACTIVE'),
        }))
        // The first form an ask applies to holds its fields.
        const holders = new Set(
            lacking.flatMap(({ askId }) => {
                const holder = asks.find(({ id }) => id === askId)?.entryKeys[0]
                return holder === undefined ? [] : [holder]
            })
        )
        const blocked = entries.filter(
            ({ key }) =>
                holders.has(key) ||
                collected.some(
                    ({ entry, result }) =>
                        entry.key === key &&
                        // A new form that sends nothing, its rules not loaded, would be dropped unsaid.
                        (!result.ok ||
                            (result.event === undefined &&
                                !entry.saved &&
                                entry.eventId === undefined))
                )
        )
        const [first] = blocked
        if (first !== undefined) {
            setHeld({ attempt })
            setProblem({
                kind: 'blocked',
                attempt,
                keys: blocked.map(({ key }) => key),
                lines: [],
            })
            focusIn(first.key, lacking, 'blocked')
            return
        }
        const [blocker] = contributed.flatMap(({ result }) =>
            result.ok ? [] : [result]
        )
        if (blocker !== undefined) {
            setHeld({ attempt })
            blocker.focus()
            return
        }
        const sent = contributed.flatMap(({ part, result }) =>
            result.ok ? [{ part, result }] : []
        )
        const toSend = collected.flatMap(({ entry, result }) =>
            result.ok && result.event !== undefined && result.changed
                ? [{ entry, event: result.event, warnings: result.warnings }]
                : []
        )
        if (toSend.length === 0 && !sent.some(({ part }) => part.dirty)) {
            setSaid('nothing')
            announce(i18n.t('Nothing to save'))
            return
        }
        const warnings = toSend.flatMap(({ entry, warnings: texts }) =>
            texts.map((text) =>
                i18n.t('{{form}}: {{text}}', {
                    ...AS_IS,
                    form: entryTitle(entry),
                    text,
                })
            )
        )
        if (status === 'COMPLETED' && !confirmed && warnings.length > 0) {
            setConfirming(warnings)
            return
        }

        sending.current = true
        setBusy(attempt)
        const result = await session.save({
            status,
            forms: toSend.map(({ entry, event }) => ({
                key: entry.key,
                event,
            })),
            contributed: sent.map(({ result }) => result),
        })
        sending.current = false
        setBusy(undefined)

        if (result.ok) {
            for (const { entry } of toSend) {
                controllers.current.get(entry.key)?.markSaved()
            }
            for (const { part } of sent) {
                part.markSaved()
            }
            setSaid('saved')
            announce(i18n.t('Visit saved'))
            onSaved?.({
                eventIds: result.eventIds,
                enrollmentIds: result.enrollmentIds,
            })
            return
        }
        for (const [key, report] of result.forms) {
            controllers.current.get(key)?.placeReport(report)
        }
        for (const [index, report] of result.parts.entries()) {
            sent[index]?.part.placeReport(report)
        }
        setProblem({
            kind: 'refused',
            attempt,
            keys: result.keys,
            lines: result.lines,
        })
        announce(i18n.t("Didn't save"), 'assertive')
    }

    return {
        formId,
        date,
        onDateChange,
        settings,
        entries,
        addable,
        adding,
        setAdding,
        add,
        addScheduled,
        addStage,
        remove,
        openEntry,
        dateOf,
        setEntryDate,
        focusKey,
        focusSeq: focus?.seq ?? 0,
        asks,
        answer: session.answer,
        bind,
        setFormDirty,
        contribute,
        markPartDirty,
        reads,
        values,
        history,
        formNote,
        outlines,
        setOutline,
        ...unfolded,
        problem,
        held,
        focusEntry: (key) =>
            focusIn(key, session.lacking(), problem?.kind ?? 'blocked'),
        busy,
        said: dirty ? undefined : said,
        confirming,
        save: (status) => void run(status, false),
        printing,
        print,
        onCancel,
        confirmComplete: () => {
            setConfirming(undefined)
            void run('COMPLETED', true)
        },
        cancelComplete: () => setConfirming(undefined),
    }
}
