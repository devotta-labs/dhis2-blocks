import type {
    PersonEvent,
    PersonRecord,
    ScheduledEventPayload,
    TrackerEnrollmentPayload,
    VisitFormEnrollment,
    VisitFormOpenEvent,
} from '@/components/visit-form'
import type { NextVisitRow } from './row'

/** What she changed in a row; `date` is `null` for typed text that is not a date. */
export interface RowEdit {
    date?: string | null
    asked?: boolean
    close?: boolean
}

/** The date the row holds before she edits it. */
export const heldDate = (row: NextVisitRow): string | undefined => {
    if (row.kind === 'booked') {
        return row.booking.scheduledAt
    }
    return row.kind === 'suggested' ? row.date : undefined
}

const closing = (row: NextVisitRow, edit?: RowEdit) =>
    row.kind === 'nothingNext' && row.closable && edit?.close === true

/** True when the row sends something she changed: so a dirty row never makes an empty import. */
export const rowDirty = (row: NextVisitRow, edit?: RowEdit): boolean =>
    closing(row, edit) ||
    // A date typed before the row became nothing next sends nothing.
    (row.kind !== 'nothingNext' &&
        (edit?.date === null || (!!edit?.date && edit.date !== heldDate(row))))

/** A saved booking whole, since an import replaces an event's fields: at this clinic, with the status and day given. */
const whole = (
    booking: VisitFormOpenEvent,
    stored: PersonEvent | undefined,
    {
        programId,
        enrollmentId,
        orgUnitId,
        scheduledAt,
        status,
    }: {
        programId: string
        enrollmentId: string
        orgUnitId: string
        scheduledAt: string
        status: ScheduledEventPayload['status']
    }
): ScheduledEventPayload => ({
    event: booking.eventId,
    program: programId,
    programStage: booking.programStageId,
    enrollment: enrollmentId,
    orgUnit: orgUnitId,
    scheduledAt,
    status,
    dataValues: booking.auto ? [] : (stored?.dataValues ?? []),
})

const storedEvent = (record: PersonRecord, eventId: string) =>
    record.events.find(({ event }) => event === eventId)

/** What a row adds to the visit's import, checked in order; `{ ok: false }` holds the save back. */
export const rowSends = ({
    row,
    edit,
    programId,
    newEventId,
    visit,
    enrollment,
    open,
}: {
    row: NextVisitRow
    edit?: RowEdit
    programId: string
    newEventId: string
    visit: { date: string; orgUnitId: string; record: PersonRecord }
    enrollment: VisitFormEnrollment
    open: readonly VisitFormOpenEvent[]
}):
    | {
          ok: true
          events: ScheduledEventPayload[]
          enrollments: TrackerEnrollmentPayload[]
      }
    | { ok: false } => {
    const { record, orgUnitId } = visit
    const own = {
        programId,
        enrollmentId: enrollment.enrollmentId,
        orgUnitId,
    }
    const nothing = { ok: true as const, events: [], enrollments: [] }

    if (row.kind === 'nothingNext') {
        const stored = record.enrollments.find(
            (e) => e.enrollment === enrollment.enrollmentId
        )
        if (!closing(row, edit) || !stored?.orgUnit) {
            return nothing
        }
        return {
            ok: true,
            enrollments: [
                {
                    enrollment: stored.enrollment,
                    trackedEntity: record.trackedEntity,
                    program: programId,
                    orgUnit: stored.orgUnit,
                    enrolledAt: stored.enrolledAt,
                    occurredAt: stored.occurredAt,
                    status: 'COMPLETED',
                    completedAt: visit.date,
                },
            ],
            events: open
                .filter((b) => !b.auto)
                .map((b) =>
                    whole(b, storedEvent(record, b.eventId), {
                        ...own,
                        scheduledAt: b.scheduledAt,
                        status: 'SKIPPED',
                    })
                ),
        }
    }

    const date = edit?.date === undefined ? heldDate(row) : edit.date
    if (
        date === undefined ||
        date === '' ||
        (row.kind === 'booked' && date === row.booking.scheduledAt)
    ) {
        return nothing
    }
    if (date === null || date <= visit.date) {
        return { ok: false }
    }
    const booking = row.kind === 'booked' ? row.booking : row.auto
    return {
        ok: true,
        enrollments: [],
        events: [
            booking
                ? whole(booking, storedEvent(record, booking.eventId), {
                      ...own,
                      scheduledAt: date,
                      status: 'SCHEDULE',
                  })
                : newEvent(row.step.programStageId, date),
        ],
    }

    function newEvent(
        programStage: string,
        scheduledAt: string
    ): ScheduledEventPayload {
        return {
            event: newEventId,
            program: programId,
            programStage,
            enrollment: enrollment.enrollmentId,
            trackedEntity: record.trackedEntity,
            orgUnit: orgUnitId,
            scheduledAt,
            status: 'SCHEDULE',
            dataValues: [],
        }
    }
}
