import type { Dhis2Calendar } from '@/components/dhis2-value-display'
import { addDaysIso } from '@/components/dhis2-value-types'
import { generateUid } from '@/components/event-form'
import type { TrackerEventPayload } from '@/components/event-form'
import type { PersonRecord, VisitAttribute, VisitProgram } from '../api/types'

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

/** A scheduled event has a due date and no visit date, so it is not a `TrackerEventPayload`. */
export type ScheduledEventPayload = Omit<
    TrackerEventPayload,
    'occurredAt' | 'status'
> & {
    scheduledAt: string
    status: 'SCHEDULE'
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

/** An active enrolment, and a scheduled event for each other stage the programme generates on enrolment and the user can write. */
export const newEnrollment = ({
    program,
    recordingStageId,
    trackedEntity,
    orgUnit,
    enrolledAt,
    occurredAt,
    attributes,
    calendar,
    enrollmentId = generateUid(),
}: {
    program: VisitProgram
    recordingStageId: string
    trackedEntity: string
    orgUnit: string
    enrolledAt: string
    occurredAt: string
    attributes: Readonly<Record<string, string>>
    calendar?: Dhis2Calendar
    /** The enrolment's id, when a form already carries it; a new one by default. */
    enrollmentId?: string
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
        // DHIS2 refuses the whole import for an event in a stage the user cannot write.
        .filter(
            (s) =>
                s.autoGenerateEvent && s.canWrite && s.id !== recordingStageId
        )
        .map((s): ScheduledEventPayload => ({
            event: generateUid(),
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
