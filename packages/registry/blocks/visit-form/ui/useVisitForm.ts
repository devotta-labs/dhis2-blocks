import { useDataEngine } from '@dhis2/app-runtime'
import i18n from '@dhis2/d2-i18n'
import { useQueryClient } from '@tanstack/react-query'
import { useCallback, useEffect, useId, useMemo, useRef, useState } from 'react'
import { announce } from '@/components/dhis2/ui/announcer'
import { generateUid, IMPORT_PARAMS } from '@/components/event-form'
import type {
    EventFormController,
    EventFormOutlineState,
} from '@/components/event-form'
import type { ValueSettings } from '@/components/dhis2-value-types'
import type { PersonRecord, VisitProgram } from '../api/types'
import { addableStages } from '../lib/addable'
import type { AddableStage } from '../lib/addable'
import { missingAttributes, newEnrollment } from '../lib/enrollment'
import { visitPayload } from '../lib/payload'
import { placeEnrollmentErrors, splitReport } from '../lib/report'
import { sendVisit } from '../lib/send'
import { visitOf } from '../lib/visit'
import { entryTitle, INCIDENT, newCareFieldId } from './context'
import type {
    NewCare,
    VisitEntry,
    VisitFormValue,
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

const entryOf = ({
    program,
    stage,
    scheduledEvent,
    enrollment,
}: AddableStage): VisitEntry => ({
    key: scheduledEvent?.event ?? generateUid(),
    program,
    stage,
    eventId: scheduledEvent?.event,
    enrollmentId: enrollment?.enrollment,
    saved: false,
    open: true,
})

/** The visit's stored forms, collapsed, and the scheduled form the host asked for. */
const openingEntries = (
    { programs, record }: VisitLoaded,
    orgUnitId: string,
    date: string,
    addEventId: string | undefined
): VisitEntry[] => {
    const stored = visitOf(record.events, orgUnitId, date).flatMap((event) => {
        const program = programs.find(({ id }) => id === event.program)
        const stage = program?.stages.find(
            ({ id }) => id === event.programStage
        )
        return program === undefined || stage === undefined
            ? []
            : [
                  {
                      key: event.event,
                      program,
                      stage,
                      eventId: event.event,
                      enrollmentId: event.enrollment || undefined,
                      saved: true,
                      open: event.event === addEventId,
                  },
              ]
    })
    const scheduled = addableStages(programs, record, orgUnitId).find(
        ({ scheduledEvent }) =>
            scheduledEvent !== undefined && scheduledEvent.event === addEventId
    )
    return scheduled === undefined ? stored : [...stored, entryOf(scheduled)]
}

/** What a new enrolment still needs, by `<programme id>/<field id>`. */
const newCareProblems = (newCare: ReadonlyMap<string, NewCare>) => {
    const problems = new Map<string, string>()
    for (const { program, missing, values } of newCare.values()) {
        const asked = [
            ...(program.displayIncidentDate ? [INCIDENT] : []),
            ...missing.map(({ id }) => id),
        ]
        for (const id of asked) {
            if (!values[id]) {
                problems.set(`${program.id}/${id}`, i18n.t('Required'))
            }
        }
    }
    return problems
}

export const useVisitForm = (
    {
        trackedEntityId,
        orgUnitId,
        date,
        onDateChange,
        addEventId,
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
    const [focusKey, setFocusKey] = useState<string>()
    const [newCare, setNewCare] = useState<ReadonlyMap<string, NewCare>>(
        new Map()
    )
    const [attempted, setAttempted] = useState(false)
    const [dirtyKeys, setDirtyKeys] = useState<ReadonlySet<string>>(new Set())
    const [problem, setProblem] = useState<VisitProblem>()
    // What DHIS2 refused about a new enrolment's asked fields, by `<programme id>/<field id>`.
    const [careRefusals, setCareRefusals] = useState<
        ReadonlyMap<string, string>
    >(new Map())
    const [busy, setBusy] = useState<'save' | 'complete'>()
    const [saved, setSaved] = useState(false)
    const [confirming, setConfirming] = useState<readonly string[]>()
    const [outlines, setOutlines] = useState<
        ReadonlyMap<string, EventFormOutlineState>
    >(new Map())
    const controllers = useRef(new Map<string, EventFormController>())
    const sending = useRef(false)

    const addable = useMemo(
        () =>
            addableStages(programs, record, orgUnitId).filter(
                ({ stage, scheduledEvent }) =>
                    scheduledEvent === undefined
                        ? stage.repeatable ||
                          !entries.some((entry) => entry.stage.id === stage.id)
                        : !entries.some(
                              ({ eventId }) => eventId === scheduledEvent.event
                          )
            ),
        [programs, record, orgUnitId, entries]
    )

    const add = (stage: AddableStage) => {
        const entry = entryOf(stage)
        setEntries([...entries, entry])
        const { program } = stage
        if (stage.enrollment === undefined && !newCare.has(program.id)) {
            setNewCare(
                new Map(newCare).set(program.id, {
                    enrollmentId: generateUid(),
                    program,
                    missing: missingAttributes(program, record),
                    values: {},
                })
            )
        }
        setAdding(false)
        setFocusKey(entry.key)
    }

    const remove = (key: string) => {
        const gone = entries.find((entry) => entry.key === key)
        const rest = entries.filter((entry) => entry.key !== key)
        setEntries(rest)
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

    const setFormDirty = useCallback((key: string, dirty: boolean) => {
        setDirtyKeys((keys) => {
            if (keys.has(key) === dirty) {
                return keys
            }
            const next = new Set(keys)
            if (dirty) {
                next.add(key)
            } else {
                next.delete(key)
            }
            return next
        })
    }, [])

    const dirty = entries.some(
        ({ key, saved: held }) => !held || dirtyKeys.has(key)
    )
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

    const run = async (status: 'COMPLETED' | undefined, confirmed: boolean) => {
        if (sending.current) {
            return
        }
        const attempt = status === undefined ? 'save' : 'complete'
        setSaved(false)
        setProblem(undefined)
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
                    ({ entry, result }) => entry.key === key && !result.ok
                )
        )
        const [first] = blocked
        if (first !== undefined) {
            setProblem({
                kind: 'blocked',
                attempt,
                keys: blocked.map(({ key }) => key),
                lines: [],
            })
            focusIn(first.key, careProblems, 'blocked')
            return
        }
        const toSend = collected.flatMap(({ entry, result }) =>
            result.ok && result.event !== undefined && result.changed
                ? [{ entry, event: result.event, warnings: result.warnings }]
                : []
        )
        if (toSend.length === 0) {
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
        const enrollments = enrolling.map(
            ({ program, values, enrollmentId }) => {
                const { [INCIDENT]: incident, ...attributes } = values
                const built = newEnrollment({
                    program,
                    recordingStageId:
                        toSend.find(
                            ({ entry }) => entry.program.id === program.id
                        )?.entry.stage.id ?? '',
                    trackedEntity: trackedEntityId,
                    orgUnit: orgUnitId,
                    enrolledAt: date,
                    // Without an incident date shown, the visit date is the incident date.
                    occurredAt:
                        program.displayIncidentDate && incident
                            ? incident
                            : date,
                    attributes,
                    calendar: settings.calendar,
                    enrollmentId,
                })
                // A stage recorded in this visit is not scheduled as well.
                return {
                    ...built,
                    scheduled: built.scheduled.filter(
                        ({ programStage }) => !recorded.has(programStage)
                    ),
                }
            }
        )
        const events = toSend.map(({ event }) => event)
        const body = visitPayload({ enrollments, events })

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
            setSaved(true)
            announce(i18n.t('Visit saved'))
            onSaved?.({
                eventIds: events.map(({ event }) => event),
                enrollmentIds: [...enrolled.values()],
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
            const split = splitReport(
                report,
                body.events.map(({ event }) => event)
            )
            const refusedKeys: string[] = []
            const owned = new Set(toSend.map(({ event }) => event.event))
            // A scheduled event of a new enrolment has no form: its errors are the visit's to say.
            const unowned = [...split.byEvent]
                .filter(([id]) => !owned.has(id))
                .flatMap(([, own]) => own.validationReport.errorReports)
            for (const { entry, event } of toSend) {
                const own = split.byEvent.get(event.event)
                if (own !== undefined) {
                    controllers.current.get(entry.key)?.placeReport(own)
                    if (own.validationReport.errorReports.length > 0) {
                        refusedKeys.push(entry.key)
                    }
                }
            }
            // An enrolment's error about a field its form asks for, such as a unique conflict, goes on that field.
            const onCare = placeEnrollmentErrors(
                [...unowned, ...split.rest.validationReport.errorReports],
                enrolling.map(({ enrollmentId, program, missing }) => ({
                    enrollmentId,
                    programId: program.id,
                    asked: missing,
                }))
            )
            setCareRefusals(onCare.fields)
            for (const field of onCare.fields.keys()) {
                const holder = toSend.find(
                    ({ entry }) =>
                        entry.enrollmentId === undefined &&
                        field.startsWith(`${entry.program.id}/`)
                )
                if (holder && !refusedKeys.includes(holder.entry.key)) {
                    refusedKeys.push(holder.entry.key)
                }
            }
            setProblem({
                kind: 'refused',
                attempt,
                keys: refusedKeys,
                lines: onCare.rest.map(({ message }) => message),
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
        remove,
        openEntry,
        focusKey,
        newCare,
        setNewCareValue,
        newCareErrors: new Map([
            ...(attempted ? newCareProblems(newCare) : []),
            ...careRefusals,
        ]),
        bind,
        setFormDirty,
        history,
        formNote,
        outlines,
        setOutline,
        problem,
        focusEntry: (key) =>
            focusIn(
                key,
                new Map([...newCareProblems(newCare), ...careRefusals]),
                problem?.kind ?? 'blocked'
            ),
        busy,
        saved: saved && !dirty,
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
