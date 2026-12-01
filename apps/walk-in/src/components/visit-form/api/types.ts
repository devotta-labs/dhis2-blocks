import type { TrackerEventPayload } from '@/components/event-form'

export interface VisitStage {
    id: string
    name: string
    repeatable: boolean
    autoGenerateEvent: boolean
    minDaysFromStart: number
    generatedByEnrollmentDate: boolean
    canWrite: boolean
}
export interface VisitAttribute {
    id: string
    name: string
    valueType: string
    unique: boolean
    searchable: boolean
    mandatory: boolean
    generated: boolean
    /** The attribute's option set, when it has one. */
    options?: { code: string; name: string }[]
}
export interface VisitProgram {
    id: string
    name: string
    trackedEntityType: string
    onlyEnrollOnce: boolean
    displayIncidentDate: boolean
    canEnroll: boolean
    stages: VisitStage[]
    attributes: VisitAttribute[]
}
/** A note on an enrolment or an event. */
interface PersonNote {
    note: string
    value: string
    storedAt?: string
    storedBy?: string
    createdBy?: { username: string; displayName?: string }
}
export interface PersonEvent {
    event: string
    program: string
    programStage: string
    enrollment: string
    orgUnit: string
    status: string
    occurredAt?: string
    scheduledAt?: string
    completedBy?: string
    createdAt?: string
    updatedAt?: string
    /** What an update of the event sends back as held, since an update replaces the event's own fields. */
    followUp?: boolean
    attributeOptionCombo?: string
    geometry?: TrackerEventPayload['geometry']
    assignedUser?: { uid: string; username?: string }
    dataValues: { dataElement: string; value: string }[]
    notes?: PersonNote[]
}
export interface PersonEnrollment {
    enrollment: string
    program: string
    /** Where she was enrolled, which sending the enrolment again needs. */
    orgUnit?: string
    status: 'ACTIVE' | 'COMPLETED' | 'CANCELLED'
    enrolledAt: string
    occurredAt?: string
    completedAt?: string
    updatedAt?: string
    notes?: PersonNote[]
}
export interface PersonRecord {
    trackedEntity: string
    trackedEntityType: string
    /** Every attribute value she holds, her enrolments' included. */
    attributes: { attribute: string; value: string }[]
    enrollments: PersonEnrollment[]
    /** Her events in every programme she is enrolled in, but those in `unavailable`. */
    events: PersonEvent[]
    /** Programmes whose events could not be read: her record there is unknown, not empty. */
    unavailable: string[]
    /** Programmes where she has more events than one read holds: only the newest are in `events`. */
    truncated: string[]
}
