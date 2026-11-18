import {
    useVisitFormEnrollments,
    useVisitFormValue,
    useVisitFormVisit,
} from '@/components/visit-form'
import type {
    ScheduleFacts,
    ScheduleProgram,
} from '@/components/visit-schedule'

/** What `nextVisit` reads for one programme: the visit, her enrolment and record, and its forms with a live value. */
export const useRowFacts = (program: ScheduleProgram): ScheduleFacts => {
    const visit = useVisitFormVisit()
    const enrollments = useVisitFormEnrollments()
    const enrollment = enrollments.get(program.programId)
    const forms = visit.forms.filter(
        ({ programId }) => programId === program.programId
    )
    // A repeat chosen by a value reads it from the form in its stage while she types.
    const timing = program.kind === 'repeat' ? program.step.timing : undefined
    const dataElementId =
        timing && 'byValue' in timing ? timing.dataElementId : ''
    const valued = dataElementId
        ? forms
              .filter(
                  ({ programStageId }) =>
                      program.kind === 'repeat' &&
                      programStageId === program.step.programStageId
              )
              .at(-1)
        : undefined
    const value = useVisitFormValue(valued?.eventId ?? '', dataElementId)
    return {
        visitDate: visit.date,
        calendar: visit.settings.calendar,
        enrollment: {
            enrolledAt: enrollment?.enrolledAt,
            occurredAt: enrollment?.occurredAt,
        },
        attributes: visit.record.attributes,
        events: visit.record.events.filter(
            (e) => e.enrollment === enrollment?.enrollmentId
        ),
        forms: forms.map(({ eventId, programStageId, occurredAt }) => ({
            eventId,
            programStageId,
            occurredAt,
            ...(eventId === valued?.eventId &&
                value !== undefined && { values: { [dataElementId]: value } }),
        })),
    }
}
