import { useDataEngine } from '@dhis2/app-runtime'
import i18n from '@dhis2/d2-i18n'
import { useQueryClient } from '@tanstack/react-query'
import { useCallback, useEffect, useId, useMemo, useRef, useState } from 'react'
import { announce } from '@/components/dhis2/ui/announcer'
import { generateUid, IMPORT_PARAMS } from '@/components/event-form'
import type {
    EventFormController,
    EventFormOutlineState,
    ImportReport,
} from '@/components/event-form'
import type { ValueSettings } from '@/components/dhis2-value-types'
import type { PersonRecord, VisitProgram } from '../api/types'
import { addableStages, scheduledById } from '../lib/addable'
import type { AddableStage } from '../lib/addable'
import { entryOf, openingEntries } from '../lib/entries'
import { careEnrollment, newCareProblems } from '../lib/newCare'
import { missingAttributes, scheduledEventIds } from '../lib/enrollment'
import { mergeById } from '../lib/merge'
import { visitPayload } from '../lib/payload'
import { visitReads } from '../lib/reads'
import { placeRefusal } from '../lib/report'
import { sendVisit } from '../lib/send'
import { createValueStore, toggled, useContributions } from './contributions'
import { useUnfolded } from './unfolded'
import { entryTitle, newCareFieldId } from './context'
import type {
    NewCare,
    VisitFormValue,
    VisitHeld,
    VisitProblem,
} from './context'
import type { VisitFormProps } from './VisitForm'

export interface VisitLoaded {
    settings: ValueSettings
    programs: readonly VisitProgram[]
    record: PersonRecord
}

// Labels and DHIS2's texts are shown as written, not HTML-escaped.
const AS_IS = { nsSeparator: '::', interpolation: { escapeValue: false } }

const UNBOUND = { ok: false, reason: 'unbound' } as const

export const useVisitForm = (
    {
        trackedEntityId,
        orgUnitId,
        date,
        onDateChange,
        addEventId,
        offerStage,
        history,
        formNote,
        onSaved,
        onDirtyChange,
        onCancel,
    }: VisitFormProps,
    loaded: VisitLoaded
): VisitFormValue => {
    const { settings, programs, record } = loaded
    const formId = useId()
    const engine = useDataEngine()
    const queryClient = useQueryClient()
    const [entries, setEntries] = useState(() =>
        openingEntries(loaded, orgUnitId, date, addEventId)
    )
    const [adding, setAdding] = useState(entries.length === 0)
    const [focus, setFocus] = useState<{ key: string; seq: number }>()
    const focusKey = focus?.key
    const setFocusKey = (key: string) =>
        setFocus((current) => ({ key, seq: (current?.seq ?? 0) + 1 }))
    const [newCare, setNewCare] = useState<ReadonlyMap<string, NewCare>>(
        new Map()
    )
    const [attempted, setAttempted] = useState(false)
    const [dirtyKeys, setDirtyKeys] = useState<ReadonlySet<string>>(new Set())
    const [problem, setProblem] = useState<VisitProblem>()
    const [held, setHeld] = useState<VisitHeld>()
    // What DHIS2 refused about a new enrolment's asked fields, by `<programme id>/<field id>`.
    const [careRefusals, setCareRefusals] = useState<
        ReadonlyMap<string, string>
    >(new Map())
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

    const addable = useMemo(
        () =>
            addableStages(programs, record, orgUnitId, offerStage).filter(
                ({ stage, scheduledEvent }) =>
                    scheduledEvent === undefined
                        ? stage.repeatable ||
                          !entries.some((entry) => entry.stage.id === stage.id)
                        : !entries.some(
                              ({ eventId }) => eventId === scheduledEvent.event
                          )
            ),
        [programs, record, orgUnitId, entries, offerStage]
    )

    const add = (stage: AddableStage) => {
        const entry = entryOf(stage)
        setEntries([...entries, entry])
        const { program } = stage
        if (stage.enrollment === undefined && !newCare.has(program.id)) {
            setNewCare(
                new Map(newCare).set(program.id, {
                    enrollmentId: generateUid(),
                    eventIds: scheduledEventIds(program),
                    program,
                    missing: missingAttributes(program, record),
                    values: {},
                })
            )
        }
        setAdding(false)
        setFocusKey(entry.key)
    }

    const addScheduled = (eventId: string) => {
        const shown = entries.find((entry) => entry.eventId === eventId)
        const stage = scheduledById(programs, record, orgUnitId).get(eventId)
        if (shown !== undefined) {
            openEntry(shown.key)
        } else if (stage !== undefined) {
            add(stage)
        }
        return shown !== undefined || stage !== undefined
    }

    const addStage = (programStageId: string) => {
        const shown = entries.find((entry) => entry.stage.id === programStageId)
        if (shown !== undefined && !shown.stage.repeatable) {
            // The menu does not list a stage on the page, so `offerStage` is asked here.
            if (
                offerStage?.({
                    programId: shown.program.id,
                    programStageId,
                }) !== false
            ) {
                openEntry(shown.key)
            }
            return
        }
        const offered = addable.find(
            ({ stage, scheduledEvent }) =>
                stage.id === programStageId && scheduledEvent === undefined
        )
        if (offered !== undefined) {
            add(offered)
        }
    }

    const remove = (key: string) => {
        const gone = entries.find((entry) => entry.key === key)
        const rest = entries.filter((entry) => entry.key !== key)
        setEntries(rest)
        // The attempt it held back is gone with it; the line counts again.
        setHeld(undefined)
        values.set(key)
        setOutlines((current) => {
            const next = new Map(current)
            next.delete(key)
            return next
        })
        const care = gone && newCare.get(gone.program.id)
        if (
            care !== undefined &&
            !rest.some(({ program }) => program.id === care.program.id)
        ) {
            const next = new Map(newCare)
            next.delete(care.program.id)
            setNewCare(next)
        }
        // The button that had focus is gone with its form.
        ;(
            document.getElementById(`${formId}-add`) ??
            document.getElementById(`${formId}-save`)
        )?.focus()
    }

    const openEntry = (key: string) => {
        setEntries(
            entries.map((entry) =>
                entry.key === key ? { ...entry, open: true } : entry
            )
        )
        setFocusKey(key)
    }

    const setNewCareValue = (programId: string, id: string, value: string) => {
        const care = newCare.get(programId)
        if (careRefusals.has(`${programId}/${id}`)) {
            const next = new Map(careRefusals)
            next.delete(`${programId}/${id}`)
            setCareRefusals(next)
        }
        if (care !== undefined) {
            setNewCare(
                new Map(newCare).set(programId, {
                    ...care,
                    values: { ...care.values, [id]: value },
                })
            )
        }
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

    /** Focus on what blocks a form: a new enrolment's field, else the form's first field in error, else its heading. */
    const focusIn = (
        key: string,
        careProblems: ReadonlyMap<string, string>,
        kind: VisitProblem['kind']
    ) => {
        const entry = entries.find((each) => each.key === key)
        if (entry === undefined) {
            return
        }
        const careField = [...careProblems.keys()].find((id) =>
            id.startsWith(`${entry.program.id}/`)
        )
        if (careField !== undefined && entry.enrollmentId === undefined) {
            document
                .getElementById(
                    newCareFieldId(
                        formId,
                        entry.program.id,
                        careField.slice(entry.program.id.length + 1)
                    )
                )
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

    const reads = useMemo(
        () =>
            visitReads({
                trackedEntityId,
                orgUnitId,
                date,
                settings,
                record,
                entries,
                newCare,
                programs,
            }),
        [
            trackedEntityId,
            orgUnitId,
            date,
            settings,
            record,
            entries,
            newCare,
            programs,
        ]
    )

    const run = async (status: 'COMPLETED' | undefined, confirmed: boolean) => {
        if (sending.current) {
            return
        }
        const attempt = status === undefined ? 'save' : 'complete'
        setSaid(undefined)
        setProblem(undefined)
        setHeld(undefined)
        setCareRefusals(new Map())
        setAttempted(true)
        const careProblems = newCareProblems(newCare)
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
        // The first form of a programme she is not in holds its enrolment's fields.
        const holders = new Set(
            [...careProblems.keys()].flatMap((id) => {
                const holder = entries.find(
                    (entry) =>
                        entry.enrollmentId === undefined &&
                        id.startsWith(`${entry.program.id}/`)
                )
                return holder === undefined ? [] : [holder.key]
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
            focusIn(first.key, careProblems, 'blocked')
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

        const recorded = new Set(toSend.map(({ entry }) => entry.stage.id))
        const enrolling = [...newCare.values()].filter(({ program }) =>
            toSend.some(
                ({ entry }) =>
                    entry.enrollmentId === undefined &&
                    entry.program.id === program.id
            )
        )
        const enrollments = enrolling.map((care) =>
            careEnrollment(care, {
                trackedEntity: trackedEntityId,
                orgUnit: orgUnitId,
                date,
                calendar: settings.calendar,
                recordedStageIds: [...recorded],
            })
        )
        const events = toSend.map(({ event }) => event)
        const body = mergeById(
            visitPayload({ enrollments, events }),
            sent.map(({ result }) => result)
        )
        const theirs = sent.map(({ part, result }) => {
            const eventIds = (result.events ?? []).map(({ event }) => event)
            const enrollmentIds = (result.enrollments ?? []).map(
                ({ enrollment }) => enrollment
            )
            return {
                eventIds,
                enrollmentIds,
                ids: new Set([...eventIds, ...enrollmentIds]),
                placeReport: (own: ImportReport) => part.placeReport(own),
            }
        })

        sending.current = true
        setBusy(attempt)
        const result = await sendVisit(
            (data) =>
                engine.mutate({
                    resource: 'tracker',
                    type: 'create',
                    params: IMPORT_PARAMS,
                    data,
                }),
            body
        )
        sending.current = false
        setBusy(undefined)

        if (result.ok) {
            void queryClient.invalidateQueries({
                queryKey: ['visit-form', 'person', trackedEntityId],
            })
            for (const { entry } of toSend) {
                controllers.current.get(entry.key)?.markSaved()
            }
            for (const { part } of sent) {
                part.markSaved()
            }
            const sentKeys = new Set(toSend.map(({ entry }) => entry.key))
            // Her new enrolments are held now: their forms belong to them, and nothing more is asked.
            const enrolled = new Map(
                enrolling.map(({ program, enrollmentId }) => [
                    program.id,
                    enrollmentId,
                ])
            )
            setEntries((current) =>
                current.map((entry) => ({
                    ...entry,
                    saved: entry.saved || sentKeys.has(entry.key),
                    enrollmentId:
                        entry.enrollmentId ?? enrolled.get(entry.program.id),
                }))
            )
            setNewCare((current) => {
                const next = new Map(current)
                for (const id of enrolled.keys()) {
                    next.delete(id)
                }
                return next
            })
            setSaid('saved')
            announce(i18n.t('Visit saved'))
            onSaved?.({
                eventIds: [
                    ...new Set([
                        ...events.map(({ event }) => event),
                        ...theirs.flatMap(({ eventIds }) => eventIds),
                    ]),
                ],
                enrollmentIds: [
                    ...new Set([
                        ...enrolled.values(),
                        ...theirs.flatMap(({ enrollmentIds }) => enrollmentIds),
                    ]),
                ],
            })
            return
        }
        const { report } = result
        if (report === undefined) {
            setProblem({
                kind: 'refused',
                attempt,
                keys: [],
                lines: result.reason === undefined ? [] : [result.reason],
            })
        } else {
            const placed = placeRefusal(report, {
                parts: theirs,
                eventIds: body.events.map(({ event }) => event),
                forms: toSend.map(({ entry, event }) => ({
                    key: entry.key,
                    eventId: event.event,
                    programId: entry.program.id,
                    startsCare: entry.enrollmentId === undefined,
                    placeReport: (own: ImportReport) =>
                        controllers.current.get(entry.key)?.placeReport(own),
                })),
                enrolments: enrolling.map(
                    ({ enrollmentId, program, missing }) => ({
                        enrollmentId,
                        programId: program.id,
                        asked: missing,
                    })
                ),
            })
            setCareRefusals(placed.fields)
            setProblem({
                kind: 'refused',
                attempt,
                keys: placed.keys,
                lines: placed.lines,
            })
        }
        announce(i18n.t("Didn't save"), 'assertive')
    }

    return {
        formId,
        trackedEntityId,
        orgUnitId,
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
        focusKey,
        focusSeq: focus?.seq ?? 0,
        newCare,
        setNewCareValue,
        newCareErrors: new Map([
            ...(attempted ? newCareProblems(newCare) : []),
            ...careRefusals,
        ]),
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
            focusIn(
                key,
                new Map([...newCareProblems(newCare), ...careRefusals]),
                problem?.kind ?? 'blocked'
            ),
        busy,
        said: dirty ? undefined : said,
        confirming,
        save: (status) => void run(status, false),
        onCancel,
        confirmComplete: () => {
            setConfirming(undefined)
            void run('COMPLETED', true)
        },
        cancelComplete: () => setConfirming(undefined),
    }
}
