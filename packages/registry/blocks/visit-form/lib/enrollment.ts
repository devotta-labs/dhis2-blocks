import type { Dhis2Calendar } from '@/components/dhis2-value-display'
import { addDaysIso } from '@/components/dhis2-value-types'
import { generateUid } from '@/components/event-form'
import type { TrackerEventPayload } from '@/components/event-form'
import type {
    PersonRecord,
    VisitAttribute,
    VisitProgram,
    VisitStage,
} from '../api/types'

export interface EnrollmentPayload {
    enrollment: string
    trackedEntity: string
    program: string
    orgUnit: string
    enrolledAt: string
    occurredAt: string
    status: 'ACTIVE'
    attributes: { attribute: string; value: string }[]
}

/** An enrolment in a tracker import: a new one, or one of hers sent again, such as to complete it. */
export interface TrackerEnrollmentPayload {
    enrollment: string
    trackedEntity: string
    program: string
    orgUnit: string
    enrolledAt: string
    occurredAt?: string
    status: 'ACTIVE' | 'COMPLETED' | 'CANCELLED'
    /** When it was completed, for one sent `COMPLETED`. */
    completedAt?: string
    attributes?: { attribute: string; value: string }[]
}

/** A scheduled or skipped event has a due date and no visit date, so it is not a `TrackerEventPayload`. */
export type ScheduledEventPayload = Omit<
    TrackerEventPayload,
    'occurredAt' | 'status'
> & {
    scheduledAt: string
    status: 'SCHEDULE' | 'SKIPPED'
}

export interface NewEnrollment {
    enrollment: EnrollmentPayload
    scheduled: ScheduledEventPayload[]
}

/** The mandatory attributes she has no value for; ones DHIS2 generates are not asked. */
export const missingAttributes = (
    program: VisitProgram,
    record: PersonRecord
): VisitAttribute[] =>
    program.attributes.filter(
        ({ id, mandatory, generated }) =>
            mandatory &&
            !generated &&
            !record.attributes.some((a) => a.attribute === id && a.value !== '')
    )

// DHIS2 refuses the whole import for an event in a stage the user cannot write.
const generates = (stage: VisitStage) =>
    stage.autoGenerateEvent && stage.canWrite

/** An id for each event the programme schedules on enrolment, by stage id: made once, when the enrolment joins the visit. */
export const scheduledEventIds = (
    program: VisitProgram
): Record<string, string> =>
    Object.fromEntries(
        program.stages.filter(generates).map(({ id }) => [id, generateUid()])
    )

/** An active enrolment, and a scheduled event for each stage the programme generates on enrolment, the user can write and the visit does not record. */
export const newEnrollment = ({
    program,
    recordedStageIds,
    trackedEntity,
    orgUnit,
    enrolledAt,
    occurredAt,
    attributes,
    calendar,
    enrollmentId = generateUid(),
    eventIds = {},
}: {
    program: VisitProgram
    /** The stages the visit records: they are not scheduled as well. */
    recordedStageIds: readonly string[]
    trackedEntity: string
    orgUnit: string
    enrolledAt: string
    occurredAt: string
    attributes: Readonly<Record<string, string>>
    calendar?: Dhis2Calendar
    /** The enrolment's id, when a form already carries it; a new one by default. */
    enrollmentId?: string
    /** The ids made for its scheduled events, by stage id (`scheduledEventIds`); a new one for a stage without. */
    eventIds?: Readonly<Record<string, string>>
}): NewEnrollment => {
    const enrollment: EnrollmentPayload = {
        enrollment: enrollmentId,
        trackedEntity,
        program: program.id,
        orgUnit,
        enrolledAt,
        occurredAt,
        status: 'ACTIVE',
        attributes: Object.entries(attributes)
            .filter(([, value]) => value !== '')
            .map(([attribute, value]) => ({ attribute, value })),
    }
    const scheduled = program.stages
        .filter((s) => generates(s) && !recordedStageIds.includes(s.id))
        .map((s): ScheduledEventPayload => ({
            event: eventIds[s.id] ?? generateUid(),
            program: program.id,
            programStage: s.id,
            enrollment: enrollment.enrollment,
            trackedEntity,
            orgUnit,
            status: 'SCHEDULE',
            scheduledAt: addDaysIso(
                s.generatedByEnrollmentDate ? enrolledAt : occurredAt,
                s.minDaysFromStart,
                calendar
            ),
            dataValues: [],
        }))
    return { enrollment, scheduled }
}
