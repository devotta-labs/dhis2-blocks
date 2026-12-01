import type {
    PersonRecord,
    VisitFormEnrollment,
    VisitFormOpenEvent,
    VisitProgram,
} from '@/components/visit-form'
import type {
    NextVisit,
    OnRequestStep,
    ScheduleStep,
} from '@/components/visit-schedule'

/** What one programme's row shows. */
export type NextVisitRow =
    | {
          kind: 'booked'
          step: ScheduleStep
          booking: VisitFormOpenEvent
          reason?: string
      }
    | {
          kind: 'suggested'
          step: ScheduleStep
          date: string
          reason: string
          /** The booking a new enrolment schedules in this stage: the suggestion's date replaces its own. */
          auto?: VisitFormOpenEvent
      }
    | { kind: 'waiting'; step: ScheduleStep; auto?: VisitFormOpenEvent }
    | { kind: 'nothingNext'; closable: boolean }
    | { kind: 'onRequest'; step: OnRequestStep; auto?: VisitFormOpenEvent }

/** The row for a programme's next visit, or none when it would write a stage she cannot. */
export const rowOf = ({
    result,
    open,
    program,
    enrollment,
    record,
    offerClose,
}: {
    result: NextVisit
    open: readonly VisitFormOpenEvent[]
    program: VisitProgram
    enrollment: VisitFormEnrollment
    record: PersonRecord
    offerClose: boolean
}) => {
    if (result.kind === 'nothingNext') {
        const stages = new Map(program.stages.map((s) => [s.id, s.canWrite]))
        const orgUnit = record.enrollments.find(
            (e) => e.enrollment === enrollment.enrollmentId
        )?.orgUnit
        return {
            kind: 'nothingNext',
            closable:
                offerClose &&
                !enrollment.isNew &&
                !!orgUnit &&
                open.every(
                    (b) => b.auto || stages.get(b.programStageId) === true
                ),
        } satisfies NextVisitRow
    }
    const { step } = result
    if (
        !program.stages.some((s) => s.id === step.programStageId && s.canWrite)
    ) {
        return undefined
    }
    const inStage = [...open]
        .filter((b) => b.programStageId === step.programStageId)
        .sort((a, b) => a.scheduledAt.localeCompare(b.scheduledAt))
    const booking = inStage.find((b) => !b.auto)
    if (booking) {
        const reason =
            result.kind === 'waiting' ? undefined : stepReason(result)
        return {
            kind: 'booked',
            step,
            booking,
            ...(reason && { reason }),
        } satisfies NextVisitRow
    }
    const auto = inStage[0]
    return auto ? ({ ...result, auto } satisfies NextVisitRow) : result
}

const stepReason = (
    result: Exclude<NextVisit, { kind: 'nothingNext' } | { kind: 'waiting' }>
) => (result.kind === 'suggested' ? result.reason : result.step.reason)
