import type { LabVisit } from './labData'
import type { MemoryForm } from './memoryVisitSource'

/** The lab's visit as the memory source holds it: the forms on the page, and every stage the clinic offers. */
export const memoryForms = (visit: LabVisit) => {
    const programs = new Map(
        visit.programs.map((program) => [program.id, program])
    )
    const formOf = (programStageId: string) => {
        const stage = visit.stages.get(programStageId)
        const program = stage && programs.get(stage.programId)
        if (stage === undefined || program === undefined) return undefined
        const form: MemoryForm = {
            title: stage.name,
            context: program.name,
            programId: program.id,
            programStageId: stage.id,
            repeatable: stage.spec.repeatable === true,
            saved: false,
            ...(program.enrollmentId !== undefined && {
                enrollmentId: program.enrollmentId,
            }),
        }
        return form
    }
    const forms = visit.placed.flatMap((programStageId) => {
        const form = formOf(programStageId)
        if (form === undefined) return []
        const stored = visit.events.find(
            (event) =>
                event.programStage === programStageId &&
                event.status !== 'SCHEDULE'
        )
        return [
            stored === undefined
                ? form
                : { ...form, eventId: stored.event, saved: true },
        ]
    })
    const offered = [...visit.stages.keys()].flatMap((programStageId) => {
        const form = formOf(programStageId)
        return form === undefined ? [] : [form]
    })
    return { forms, offered }
}
