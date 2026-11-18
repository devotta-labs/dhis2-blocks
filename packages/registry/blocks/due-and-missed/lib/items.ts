import i18n from '@dhis2/d2-i18n'
import { storedDay } from '@/components/dhis2-value-display'
import type { Dhis2Calendar } from '@/components/dhis2-value-display'
import { lateness, stepOf } from '@/components/visit-schedule'
import type { VisitSchedule } from '@/components/visit-schedule'
import type { DueProgramNames } from '../api/schemas'
import type { DueAndMissedProps, DueItem } from './types'

export interface DueItemsInput {
    record: DueAndMissedProps['record']
    schedule?: VisitSchedule
    today: string
    calendar: Dhis2Calendar
    dueBy?: string
    orgUnitId?: string
    exclude?: readonly string[]
    names?: ReadonlyMap<string, DueProgramNames>
}

const OPEN = new Set(['SCHEDULE', 'OVERDUE'])

/** Her open bookings: scheduled, not yet held, in an active enrolment, sorted by day, programme name, then label. */
export const dueItems = ({
    record,
    schedule,
    today,
    calendar,
    dueBy,
    orgUnitId,
    exclude,
    names,
}: DueItemsInput): DueItem[] => {
    const active = new Set(
        record.enrollments
            .filter(({ status }) => status === 'ACTIVE')
            .map(({ enrollment }) => enrollment)
    )
    const items: DueItem[] = []
    for (const event of record.events) {
        const day = event.scheduledAt && storedDay(event.scheduledAt)
        if (
            !day ||
            !OPEN.has(event.status) ||
            event.occurredAt ||
            !active.has(event.enrollment) ||
            (dueBy !== undefined && day > dueBy) ||
            (orgUnitId !== undefined && event.orgUnit !== orgUnitId) ||
            exclude?.includes(event.event)
        ) {
            continue
        }
        const found = schedule && stepOf(schedule, event.programStage)
        const program = names?.get(event.program)
        const { state, late } = lateness(
            day,
            found?.step.lateAfterDays ?? 0,
            today,
            calendar
        )
        items.push({
            eventId: event.event,
            programId: event.program,
            programStageId: event.programStage,
            enrollmentId: event.enrollment,
            scheduledAt: day,
            label:
                found?.step.label ??
                program?.stages.get(event.programStage) ??
                i18n.t('A booked form'),
            ...(program && { programName: program.name }),
            state,
            ...(late && { late }),
        })
    }
    return items.sort(
        (a, b) =>
            a.scheduledAt.localeCompare(b.scheduledAt) ||
            (a.programName ?? '').localeCompare(b.programName ?? '') ||
            a.label.localeCompare(b.label)
    )
}
