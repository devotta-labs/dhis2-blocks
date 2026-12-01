import { useRef, useState } from 'react'
import type { ValueSettings } from '@/components/dhis2-value-types'
import { generateUid, type TrackerEventPayload } from '@/components/event-form'
import type {
    VisitAdded,
    VisitEntry,
    VisitLoad,
    VisitSaveRequest,
    VisitSaveResult,
    VisitSession,
    VisitSource,
    VisitSubject,
} from '@/components/visit-form'

/** One form the memory source holds or offers. */
export interface MemoryForm {
    title: string
    context: string
    programId: string
    programStageId: string
    repeatable: boolean
    /** A stored event of today's visit. */
    eventId?: string
    saved: boolean
    /** Absent: the save would start her care. */
    enrollmentId?: string
}

export interface MemoryOptions {
    trackedEntityId: string
    orgUnitId: string
    settings: ValueSettings
    /** The forms the visit opens with, until a save keeps others. */
    forms: readonly MemoryForm[]
    /** Every stage that can be added. */
    offered: readonly MemoryForm[]
    /** When true, `save` refuses. */
    refuse: boolean
    /** Told of each save: what it was sent, and whether it kept it. */
    onSave(saved: { forms: number; contributed: number; kept: boolean }): void
    /** Given the events of each save it keeps, so the forms can read them back. */
    keep?(events: readonly TrackerEventPayload[]): void
}

const READY = { status: 'ready', loaded: null } satisfies VisitLoad<null>

/**
 * A visit held in memory: its forms, an add menu of the offered stages, and a save that keeps what it is sent. What a
 * save keeps outlives the session: the next session of the same source on that date, a form or a viewer, opens on the
 * stored forms.
 */
export const createMemoryVisitSource = (options: MemoryOptions) => {
    const stored = new Map<string, readonly VisitEntry[]>()

    const useLoad = () => READY

    const useSession = (subject: VisitSubject) => {
        const [enrollments] = useState(
            () =>
                new Map(
                    [...options.forms, ...options.offered]
                        .filter(
                            ({ enrollmentId }) => enrollmentId === undefined
                        )
                        .map(({ programId }) => [programId, generateUid()])
                )
        )
        const entryOf = (form: MemoryForm, key: string, open: boolean) => {
            const enrollment = enrollments.get(form.programId)
            return {
                key,
                title: form.title,
                context: form.context,
                programId: form.programId,
                programStageId: form.programStageId,
                trackedEntityId: options.trackedEntityId,
                orgUnitId: options.orgUnitId,
                eventId: form.eventId,
                enrollmentId: form.enrollmentId,
                ...(form.enrollmentId === undefined &&
                    enrollment !== undefined && {
                        newEnrollment: {
                            enrollment,
                            enrolledAt: subject.date,
                            occurredAt: subject.date,
                        },
                    }),
                saved: form.saved,
                ...(form.saved && { occurredAt: subject.date }),
                open,
            } satisfies VisitEntry
        }
        const [entries, setEntries] = useState<readonly VisitEntry[]>(
            () =>
                stored.get(subject.date) ??
                options.forms.map((form) =>
                    entryOf(form, form.eventId ?? generateUid(), !form.saved)
                )
        )
        const kept = useRef<TrackerEventPayload[]>([])

        const onPage = (programStageId: string) =>
            entries.find((entry) => entry.programStageId === programStageId)
        const offeredOf = (programStageId: string) =>
            options.offered.find(
                (form) => form.programStageId === programStageId
            )
        const append = (form: MemoryForm) => {
            const key = generateUid()
            const entry = entryOf(
                { ...form, eventId: undefined, saved: false },
                key,
                true
            )
            setEntries((current) => [...current, entry])
            return key
        }
        const open = (key: string) =>
            setEntries((current) =>
                current.map((entry) =>
                    entry.key === key ? { ...entry, open: true } : entry
                )
            )

        const addStage = (programStageId: string) => {
            const form = offeredOf(programStageId)
            if (form === undefined) return undefined
            const shown = onPage(programStageId)
            if (shown !== undefined && !form.repeatable) {
                open(shown.key)
                return { key: shown.key, added: false } satisfies VisitAdded
            }
            return { key: append(form), added: true } satisfies VisitAdded
        }

        const save = async (request: VisitSaveRequest) => {
            options.onSave({
                forms: request.forms.length,
                contributed: request.contributed.length,
                kept: !options.refuse,
            })
            if (options.refuse) {
                return {
                    ok: false,
                    forms: new Map(),
                    parts: [],
                    keys: request.forms.slice(0, 1).map((form) => form.key),
                    lines: ['The memory source was told to refuse'],
                } satisfies VisitSaveResult
            }
            const events = request.forms.map((form) => form.event)
            kept.current = [...kept.current, ...events]
            options.keep?.(events)
            const sent = new Map(
                request.forms.map((form) => [
                    form.key,
                    {
                        day: form.event.occurredAt.slice(0, 10),
                        eventId: form.event.event,
                    },
                ])
            )
            const next = entries.map((entry) => {
                const each = sent.get(entry.key)
                return each === undefined
                    ? entry
                    : {
                          ...entry,
                          saved: true,
                          occurredAt: each.day,
                          eventId: each.eventId,
                      }
            })
            stored.set(
                subject.date,
                next
                    .filter((entry) => entry.saved)
                    .map((entry) => ({ ...entry, open: false }))
            )
            setEntries(next)
            return {
                ok: true,
                eventIds: events.map((event) => event.event),
                enrollmentIds: [],
            } satisfies VisitSaveResult
        }

        return {
            settings: options.settings,
            entries,
            addable: options.offered
                .filter(
                    (form) =>
                        form.repeatable ||
                        onPage(form.programStageId) === undefined
                )
                .map(({ programStageId, title, context }) => ({
                    id: programStageId,
                    title,
                    context,
                })),
            add: (id: string) => {
                const form = offeredOf(id)
                return form === undefined ? undefined : append(form)
            },
            addScheduled: () => undefined,
            addStage,
            remove: (key: string) =>
                setEntries((current) =>
                    current.filter((entry) => entry.key !== key)
                ),
            open,
            asks: [],
            answer: () => {},
            begin: () => [],
            lacking: () => [],
            save,
        } satisfies VisitSession
    }

    return { useLoad, useSession } satisfies VisitSource<null>
}
