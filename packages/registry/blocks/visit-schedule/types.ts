import type { Dhis2Calendar } from '@/components/dhis2-value-display'

/** Years, months and days, added in that order on the system calendar: what `addToCalendarDate` takes. */
export interface ScheduleDuration {
    years?: number
    months?: number
    days?: number
}

/** The date a step counts from. */
export type ScheduleAnchor =
    | { from: 'enrollmentDate' }
    | { from: 'incidentDate' }
    /** A date attribute of the person, such as date of birth. */
    | { from: 'attribute'; attributeId: string }
    /** Her latest recorded event in this stage in the same enrolment, by its date: postnatal checks from Birth. */
    | { from: 'event'; programStageId: string }

export interface ScheduleTiming {
    after: ScheduleDuration
    /** Why this date, shown with it: "34 weeks", "at 18 months", "resupply in 13 weeks". */
    reason: string
}

interface ScheduleStepBase {
    programStageId: string
    /** What the booking is, in both blocks: "ANC contact 5", "9-month vaccines (MR 1)", "Check-up follow-up". */
    label: string
    /** A booking is missed once its date is more than this many days past. Default 0. */
    lateAfterDays?: number
}

export interface SequenceStep extends ScheduleStepBase {
    anchor: ScheduleAnchor
    after: ScheduleDuration
    reason: string
    /** No sooner than this after the step before it was recorded: a minimum interval between doses. */
    minAfterPrevious?: ScheduleDuration
}

export interface RepeatStep extends ScheduleStepBase {
    /** From her latest event in this stage: a fixed interval, or one chosen by a value in that event. */
    timing:
        | ScheduleTiming
        | {
              dataElementId: string
              byValue: Record<string, ScheduleTiming>
              otherwise?: ScheduleTiming
          }
}

export interface OnRequestStep extends ScheduleStepBase {
    /** Shown once she asks for a date: "Asked for". */
    reason: string
}

export type ScheduleStep = SequenceStep | RepeatStep | OnRequestStep

export type ScheduleProgram =
    | {
          programId: string
          /** Steps in order, each in its own stage: antenatal contacts, vaccine contacts. */
          kind: 'sequence'
          steps: SequenceStep[]
          /** A step whose date has passed: left out ('skip') or still the next, booked as soon as allowed ('catchUp'). */
          passed: 'skip' | 'catchUp'
          /** With nothing next, offer to close the enrolment. */
          offerClose?: boolean
      }
    /** One step that books itself again at every visit: family planning resupply. */
    | { programId: string; kind: 'repeat'; step: RepeatStep }
    /** One step booked only when she asks: a check-up follow-up. */
    | { programId: string; kind: 'onRequest'; step: OnRequestStep }

export interface VisitSchedule {
    /** In the order Next visits lists them. */
    programs: ScheduleProgram[]
}

/** One of her events as stored; `visit-form`'s `PersonEvent` fits. */
export interface ScheduleEvent {
    event: string
    programStage: string
    status: string
    occurredAt?: string
    scheduledAt?: string
    dataValues?: readonly { dataElement: string; value: string }[]
}

/** What `nextVisit` reads: the visit, her enrolment and record, and the forms on the page. */
export interface ScheduleFacts {
    /** The visit's day; empty while it is not chosen. */
    visitDate: string
    calendar: Dhis2Calendar
    enrollment: { enrolledAt?: string; occurredAt?: string }
    attributes: readonly { attribute: string; value: string }[]
    /** Her events in this enrolment, as stored. */
    events: readonly ScheduleEvent[]
    /** The forms on the page in this programme, with live values. */
    forms: readonly {
        eventId: string
        programStageId: string
        occurredAt?: string
        values?: Readonly<Record<string, string>>
    }[]
}

export type NextVisit =
    | { kind: 'suggested'; step: ScheduleStep; date: string; reason: string }
    | { kind: 'waiting'; step: ScheduleStep }
    | { kind: 'nothingNext' }
    | { kind: 'onRequest'; step: OnRequestStep }
