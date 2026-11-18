import type { ScheduleProgram, ScheduleStep, VisitSchedule } from './types'

/** The step a stage belongs to and its programme, for labels and `lateAfterDays`. */
export const stepOf = (
    schedule: VisitSchedule,
    programStageId: string
): { program: ScheduleProgram; step: ScheduleStep } | undefined => {
    for (const program of schedule.programs) {
        const steps =
            program.kind === 'sequence' ? program.steps : [program.step]
        const step = steps.find((s) => s.programStageId === programStageId)
        if (step) {
            return { program, step }
        }
    }
    return undefined
}
