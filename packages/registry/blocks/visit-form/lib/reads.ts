import { storedDay } from '@/components/dhis2-value-display'
import type { ValueSettings } from '@/components/dhis2-value-types'
import type { PersonRecord, VisitProgram } from '../api/types'
import type { NewCare, TrackerEntry } from './trackerEntry'
import { isScheduled, scheduledById } from './addable'
import { careEnrollment } from './newCare'

/** The enrolment the visit uses in a programme: the one she is in, or the one it is starting. */
export interface VisitFormEnrollment {
    enrollmentId: string
    /** Whether the visit starts it on Save. */
    starting: boolean
    /** The same as `starting`: it is not in DHIS2 yet. */
    isNew: boolean
    /** `YYYY-MM-DD`; a new one's follow what is typed. */
    enrolledAt?: string
    occurredAt?: string
}

/** By programme id. */
export type VisitFormEnrollments = ReadonlyMap<string, VisitFormEnrollment>

/** An event the save leaves scheduled. */
export interface VisitFormOpenEvent {
    eventId: string
    programStageId: string
    /** `YYYY-MM-DD`. */
    scheduledAt: string
    /** Whether a new enrolment schedules it by itself; its id is made when the enrolment joins the visit. */
    auto: boolean
    /** Whether `addScheduled` adds it: hers at this clinic, in a programme it offers and a stage the user can write. */
    addable: boolean
}

/** By programme id. */
export type VisitFormEvents = ReadonlyMap<string, readonly VisitFormOpenEvent[]>

/** A form on the page. */
export interface VisitFormFormRead {
    programId: string
    programStageId: string
    /** The event it edits or creates, the id it is saved and imported under, which `useVisitFormValue` takes. */
    eventId: string
    enrollmentId?: string
    /** `YYYY-MM-DD`: a stored event's own day, else the visit's. */
    occurredAt?: string
}

export interface VisitFormVisit {
    date: string
    orgUnitId: string
    /** The calendar and date format the forms use. */
    settings: ValueSettings
    /** The record the visit stands on. */
    record: PersonRecord
    forms: VisitFormFormRead[]
    /** The clinic's registration programmes with their stages, `canWrite` included. */
    programs: readonly VisitProgram[]
}

/** What the parts of the page read of the visit. */
export interface VisitReads {
    visit: VisitFormVisit
    enrollments: VisitFormEnrollments
    events: VisitFormEvents
}

/** What the parts of the page read of the visit: the visit itself, its enrolments and what it leaves scheduled. */
export const visitReads = ({
    trackedEntityId,
    orgUnitId,
    date,
    settings,
    record,
    entries,
    newCare,
    programs,
}: {
    trackedEntityId: string
    orgUnitId: string
    date: string
    settings: ValueSettings
    record: PersonRecord
    entries: readonly TrackerEntry[]
    newCare: ReadonlyMap<string, NewCare>
    /** The clinic's programmes, which say what `addScheduled` adds. */
    programs: readonly VisitProgram[]
}): VisitReads => {
    const enrollments = new Map<string, VisitFormEnrollment>()
    for (const e of record.enrollments) {
        if (e.status === 'ACTIVE') {
            enrollments.set(e.program, {
                enrollmentId: e.enrollment,
                starting: false,
                isNew: false,
                enrolledAt: storedDay(e.enrolledAt),
                occurredAt: storedDay(e.occurredAt ?? ''),
            })
        }
    }
    // Without a visit date a new enrolment cannot be dated: it is listed by its id alone, and schedules nothing yet.
    const undated = date === '' ? [...newCare.values()] : []
    for (const { program, enrollmentId } of undated) {
        enrollments.set(program.id, {
            enrollmentId,
            starting: true,
            isNew: true,
        })
    }
    const starting = (date === '' ? [] : [...newCare.values()]).map((care) =>
        careEnrollment(care, {
            trackedEntity: trackedEntityId,
            orgUnit: orgUnitId,
            date,
            calendar: settings.calendar,
            recordedStageIds: entries
                .filter(({ program }) => program.id === care.program.id)
                .map(({ stage }) => stage.id),
        })
    )
    for (const { enrollment } of starting) {
        enrollments.set(enrollment.program, {
            enrollmentId: enrollment.enrollment,
            starting: true,
            isNew: true,
            enrolledAt: enrollment.enrolledAt,
            occurredAt: enrollment.occurredAt,
        })
    }

    const events = new Map<string, VisitFormOpenEvent[]>()
    const list = (program: string, event: VisitFormOpenEvent) =>
        events.set(program, [...(events.get(program) ?? []), event])
    // A scheduled event a form fills is the visit's, not left scheduled.
    const filled = new Set(entries.map(({ eventId }) => eventId))
    const scheduled = scheduledById(programs, record, orgUnitId)
    for (const event of record.events) {
        if (
            isScheduled(event) &&
            !filled.has(event.event) &&
            enrollments.get(event.program)?.enrollmentId === event.enrollment
        ) {
            list(event.program, {
                eventId: event.event,
                programStageId: event.programStage,
                scheduledAt: storedDay(event.scheduledAt ?? '') ?? '',
                auto: false,
                addable: scheduled.has(event.event),
            })
        }
    }
    for (const { scheduled } of starting) {
        for (const event of scheduled) {
            list(event.program, {
                eventId: event.event,
                programStageId: event.programStage,
                scheduledAt: event.scheduledAt,
                auto: true,
                addable: false,
            })
        }
    }

    return {
        visit: {
            date,
            orgUnitId,
            settings,
            record,
            programs,
            forms: entries.map(({ key, program, stage, enrollmentId }) => {
                const stored = record.events.find(({ event }) => event === key)
                return {
                    programId: program.id,
                    programStageId: stage.id,
                    eventId: key,
                    enrollmentId:
                        enrollmentId ?? newCare.get(program.id)?.enrollmentId,
                    occurredAt:
                        storedDay(stored?.occurredAt ?? '') ??
                        (date || undefined),
                }
            }),
        },
        enrollments,
        events,
    }
}
