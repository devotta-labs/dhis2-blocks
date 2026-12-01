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
    /** The forms the visit opens with. */
    forms: readonly MemoryForm[]
    /** Every stage that can be added. */
    offered: readonly MemoryForm[]
    /** When true, `save` refuses. */
    refuse: boolean
    /** Told of each save: what it was sent, and whether it kept it. */
    onSave(saved: { forms: number; contributed: number; kept: boolean }): void
}

const READY: VisitLoad<null> = { status: 'ready', loaded: null }

/** A visit held in memory: its forms, an add menu of the offered stages, and a save that keeps what it is sent. */
export const createMemoryVisitSource = (
    options: MemoryOptions
): VisitSource<null> => {
    const useLoad = (): VisitLoad<null> => READY

    const useSession = (subject: VisitSubject): VisitSession => {
        // One new enrolment per programme she is not in, made once.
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
        const entryOf = (
            form: MemoryForm,
            key: string,
            open: boolean
        ): VisitEntry => {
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
                // A stored form is of the visit's day.
                ...(form.saved && { occurredAt: subject.date }),
                open,
            }
        }
        const [entries, setEntries] = useState<readonly VisitEntry[]>(() =>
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

        const addStage = (programStageId: string): VisitAdded | undefined => {
            const form = offeredOf(programStageId)
            if (form === undefined) return undefined
            const shown = onPage(programStageId)
            if (shown !== undefined && !form.repeatable) {
                open(shown.key)
                return { key: shown.key, added: false }
            }
            return { key: append(form), added: true }
        }

        const save = async (
            request: VisitSaveRequest
        ): Promise<VisitSaveResult> => {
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
                }
            }
            kept.current = [
                ...kept.current,
                ...request.forms.map((form) => form.event),
            ]
            const sent = new Map(
                request.forms.map((form) => [
                    form.key,
                    form.event.occurredAt.slice(0, 10),
                ])
            )
            setEntries((current) =>
                current.map((entry) => {
                    const day = sent.get(entry.key)
                    return day === undefined
                        ? entry
                        : { ...entry, saved: true, occurredAt: day }
                })
            )
            return {
                ok: true,
                eventIds: request.forms.map((form) => form.event.event),
                enrollmentIds: [],
            }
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
            add: (id) => {
                const form = offeredOf(id)
                return form === undefined ? undefined : append(form)
            },
            addScheduled: () => undefined,
            addStage,
            remove: (key) =>
                setEntries((current) =>
                    current.filter((entry) => entry.key !== key)
                ),
            open,
            asks: [],
            answer: () => {},
            begin: () => [],
            lacking: () => [],
            save,
        }
    }

    return { useLoad, useSession }
}
