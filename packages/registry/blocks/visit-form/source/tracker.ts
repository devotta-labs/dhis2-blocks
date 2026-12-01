import { useDataEngine } from '@dhis2/app-runtime'
import i18n from '@dhis2/d2-i18n'
import { useQueryClient } from '@tanstack/react-query'
import { useMemo, useState } from 'react'
import { generateUid, IMPORT_PARAMS } from '@/components/event-form'
import type { ImportReport } from '@/components/event-form'
import type { VisitFormClient } from '../api/client'
import { addableStages, scheduledById } from '../lib/addable'
import type { AddableStage } from '../lib/addable'
import { entryOf, openingEntries } from '../lib/entries'
import { missingAttributes, scheduledEventIds } from '../lib/enrollment'
import { mergeById } from '../lib/merge'
import { careEnrollment, newCareProblems } from '../lib/newCare'
import { visitPayload } from '../lib/payload'
import { visitReads } from '../lib/reads'
import { placeRefusal } from '../lib/report'
import { sendVisit } from '../lib/send'
import { INCIDENT } from '../lib/trackerEntry'
import type { NewCare, TrackerEntry } from '../lib/trackerEntry'
import { useTrackerLoad } from './trackerLoad'
import type { TrackerLoaded } from './trackerLoad'
import type {
    VisitAdded,
    VisitAsk,
    VisitAskProblem,
    VisitEntry,
    VisitLoad,
    VisitSaveRequest,
    VisitSaveResult,
    VisitSession,
    VisitSource,
    VisitSubject,
} from './types'

export type { TrackerLoaded } from './trackerLoad'

// Labels and DHIS2's texts are shown as written, not HTML-escaped.
const AS_IS = { nsSeparator: '::', interpolation: { escapeValue: false } }

/** The problems of `<programme id>/<field id>` keys: the programme's ask and its field. */
const problemsOf = (problems: ReadonlyMap<string, string>): VisitAskProblem[] =>
    [...problems.keys()].map((id) => {
        const slash = id.indexOf('/')
        return { askId: id.slice(0, slash), fieldId: id.slice(slash + 1) }
    })

/** The id an addable stage is offered under. */
const offeredId = ({ program, stage, scheduledEvent }: AddableStage) =>
    scheduledEvent?.event ?? `${program.id}/${stage.id}`

/**
 * The visit as DHIS2's tracker holds it: her events at the clinic on the date, forms of her programmes' stages, an
 * enrolment started with a form of a programme she is not in, and one tracker import on save.
 */
export const createTrackerVisitSource = (
    options: { client?: VisitFormClient } = {}
): VisitSource<TrackerLoaded> => {
    const useLoad = (subject: VisitSubject): VisitLoad<TrackerLoaded> =>
        useTrackerLoad(options.client, subject)

    const useSession = (
        {
            trackedEntityId,
            orgUnitId,
            date,
            addEventId,
            offerStage,
        }: VisitSubject,
        loaded: TrackerLoaded
    ): VisitSession => {
        const { settings, programs, record } = loaded
        const engine = useDataEngine()
        const queryClient = useQueryClient()
        const [entries, setEntries] = useState<TrackerEntry[]>(() =>
            openingEntries(loaded, orgUnitId, date, addEventId)
        )
        const [newCare, setNewCare] = useState<ReadonlyMap<string, NewCare>>(
            new Map()
        )
        const [attempted, setAttempted] = useState(false)
        // What DHIS2 refused about a new enrolment's asked fields, by `<programme id>/<field id>`.
        const [careRefusals, setCareRefusals] = useState<
            ReadonlyMap<string, string>
        >(new Map())

        const offered = useMemo(
            () =>
                addableStages(programs, record, orgUnitId, offerStage).filter(
                    ({ stage, scheduledEvent }) =>
                        scheduledEvent === undefined
                            ? stage.repeatable ||
                              !entries.some(
                                  (entry) => entry.stage.id === stage.id
                              )
                            : !entries.some(
                                  ({ eventId }) =>
                                      eventId === scheduledEvent.event
                              )
                ),
            [programs, record, orgUnitId, entries, offerStage]
        )

        const addOffered = (stage: AddableStage) => {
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
            return entry.key
        }

        const open = (key: string) => {
            setEntries((current) =>
                current.map((entry) =>
                    entry.key === key ? { ...entry, open: true } : entry
                )
            )
        }

        const add = (id: string) => {
            const stage = offered.find((each) => offeredId(each) === id)
            return stage === undefined ? undefined : addOffered(stage)
        }

        const addScheduled = (eventId: string): VisitAdded | undefined => {
            const shown = entries.find((entry) => entry.eventId === eventId)
            const stage = scheduledById(programs, record, orgUnitId).get(
                eventId
            )
            if (shown !== undefined) {
                open(shown.key)
                return { key: shown.key, added: false }
            }
            if (stage !== undefined) {
                return { key: addOffered(stage), added: true }
            }
            return undefined
        }

        const addStage = (programStageId: string): VisitAdded | undefined => {
            const shown = entries.find(
                (entry) => entry.stage.id === programStageId
            )
            if (shown !== undefined && !shown.stage.repeatable) {
                // The menu does not list a stage on the page, so `offerStage` is asked here.
                if (
                    offerStage?.({
                        programId: shown.program.id,
                        programStageId,
                    }) !== false
                ) {
                    open(shown.key)
                    return { key: shown.key, added: false }
                }
                return undefined
            }
            const stage = offered.find(
                (each) =>
                    each.stage.id === programStageId &&
                    each.scheduledEvent === undefined
            )
            return stage === undefined
                ? undefined
                : { key: addOffered(stage), added: true }
        }

        const remove = (key: string) => {
            const gone = entries.find((entry) => entry.key === key)
            const rest = entries.filter((entry) => entry.key !== key)
            setEntries(rest)
            const care = gone && newCare.get(gone.program.id)
            if (
                care !== undefined &&
                !rest.some(({ program }) => program.id === care.program.id)
            ) {
                const next = new Map(newCare)
                next.delete(care.program.id)
                setNewCare(next)
            }
        }

        const answer = (programId: string, id: string, value: string) => {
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

        // The first form of a programme she is not in asks for what starting her care needs.
        const asks = useMemo((): VisitAsk[] => {
            const errors = new Map([
                ...(attempted ? newCareProblems(newCare) : []),
                ...careRefusals,
            ])
            return [...newCare.values()].flatMap(
                ({ program, missing, values }) => {
                    const entryKeys = entries
                        .filter(
                            (entry) =>
                                entry.enrollmentId === undefined &&
                                entry.program.id === program.id
                        )
                        .map(({ key }) => key)
                    if (entryKeys.length === 0) {
                        return []
                    }
                    const field = (
                        id: string,
                        label: string,
                        valueType: string,
                        options?: readonly { code: string; name: string }[]
                    ) => ({
                        id,
                        label,
                        valueType,
                        ...(options && { options }),
                        value: values[id],
                        error: errors.get(`${program.id}/${id}`),
                    })
                    return [
                        {
                            id: program.id,
                            entryKeys,
                            caption: i18n.t('Starts care in {{program}}', {
                                ...AS_IS,
                                program: program.name,
                            }),
                            fields: [
                                ...(program.displayIncidentDate
                                    ? [
                                          field(
                                              INCIDENT,
                                              i18n.t('Incident date'),
                                              'DATE'
                                          ),
                                      ]
                                    : []),
                                ...missing.map(
                                    ({ id, name, valueType, options }) =>
                                        field(id, name, valueType, options)
                                ),
                            ],
                        },
                    ]
                }
            )
        }, [entries, newCare, attempted, careRefusals])

        const shown = useMemo(
            (): VisitEntry[] =>
                entries.map(
                    ({
                        key,
                        program,
                        stage,
                        eventId,
                        enrollmentId,
                        saved,
                        occurredAt,
                        open: isOpen,
                    }) => {
                        const care =
                            enrollmentId === undefined
                                ? newCare.get(program.id)
                                : undefined
                        const incident = care?.values[INCIDENT]
                        return {
                            key,
                            title: stage.name,
                            context: program.name,
                            programId: program.id,
                            programStageId: stage.id,
                            trackedEntityId,
                            orgUnitId,
                            eventId,
                            enrollmentId,
                            newEnrollment: care && {
                                enrollment: care.enrollmentId,
                                enrolledAt: date,
                                occurredAt:
                                    program.displayIncidentDate && incident
                                        ? incident
                                        : date,
                            },
                            saved,
                            occurredAt,
                            open: isOpen,
                        }
                    }
                ),
            [entries, newCare, date, trackedEntityId, orgUnitId]
        )

        const addable = useMemo(
            () =>
                offered.map((each) => ({
                    id: offeredId(each),
                    title: each.stage.name,
                    context: each.program.name,
                })),
            [offered]
        )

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

        const save = async (
            request: VisitSaveRequest
        ): Promise<VisitSaveResult> => {
            const toSend = request.forms.flatMap(({ key, event }) => {
                const entry = entries.find((each) => each.key === key)
                return entry === undefined ? [] : [{ entry, event }]
            })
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
            const events = request.forms.map(({ event }) => event)
            const body = mergeById(
                visitPayload({ enrollments, events }),
                request.contributed
            )
            const parts: ImportReport[] = []
            const theirs = request.contributed.map((result, index) => {
                const eventIds = (result.events ?? []).map(({ event }) => event)
                const enrollmentIds = (result.enrollments ?? []).map(
                    ({ enrollment }) => enrollment
                )
                return {
                    eventIds,
                    enrollmentIds,
                    ids: new Set([...eventIds, ...enrollmentIds]),
                    placeReport: (own: ImportReport) => {
                        parts[index] = own
                    },
                }
            })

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

            if (result.ok) {
                void queryClient.invalidateQueries({
                    queryKey: ['visit-form', 'person', trackedEntityId],
                })
                // Each sent form is held on the day it was sent with.
                const sentDays = new Map(
                    toSend.map(({ entry, event }) => [
                        entry.key,
                        event.occurredAt.slice(0, 10),
                    ])
                )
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
                        saved: entry.saved || sentDays.has(entry.key),
                        occurredAt: sentDays.get(entry.key) ?? entry.occurredAt,
                        enrollmentId:
                            entry.enrollmentId ??
                            enrolled.get(entry.program.id),
                    }))
                )
                setNewCare((current) => {
                    const next = new Map(current)
                    for (const id of enrolled.keys()) {
                        next.delete(id)
                    }
                    return next
                })
                return {
                    ok: true,
                    eventIds: [
                        ...new Set([
                            ...events.map(({ event }) => event),
                            ...theirs.flatMap(({ eventIds }) => eventIds),
                        ]),
                    ],
                    enrollmentIds: [
                        ...new Set([
                            ...enrolled.values(),
                            ...theirs.flatMap(
                                ({ enrollmentIds }) => enrollmentIds
                            ),
                        ]),
                    ],
                }
            }
            const { report } = result
            if (report === undefined) {
                return {
                    ok: false,
                    forms: new Map(),
                    parts: [],
                    keys: [],
                    lines: result.reason === undefined ? [] : [result.reason],
                }
            }
            const forms = new Map<string, ImportReport>()
            const placed = placeRefusal(report, {
                parts: theirs,
                eventIds: body.events.map(({ event }) => event),
                forms: toSend.map(({ entry, event }) => ({
                    key: entry.key,
                    eventId: event.event,
                    programId: entry.program.id,
                    startsCare: entry.enrollmentId === undefined,
                    placeReport: (own: ImportReport) => {
                        forms.set(entry.key, own)
                    },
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
            return {
                ok: false,
                forms,
                parts,
                keys: placed.keys,
                lines: placed.lines,
            }
        }

        return {
            settings,
            entries: shown,
            addable,
            add,
            addScheduled,
            addStage,
            remove,
            open,
            asks,
            answer,
            begin: () => {
                setCareRefusals(new Map())
                setAttempted(true)
                return problemsOf(newCareProblems(newCare))
            },
            lacking: () =>
                problemsOf(
                    new Map([...newCareProblems(newCare), ...careRefusals])
                ),
            save,
            reads,
        }
    }

    return { useLoad, useSession }
}
