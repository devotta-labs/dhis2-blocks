import type {
    PersonEnrollment,
    PersonEvent,
    PersonRecord,
    VisitProgram,
    VisitStage,
} from '../api/types'

export interface AddableStage {
    program: VisitProgram
    stage: VisitStage
    scheduledEvent?: PersonEvent
    enrollment?: PersonEnrollment
}

// Only SCHEDULE and OVERDUE mean "scheduled, no visit date yet"; no other status is read.
const UNDATED = new Set(['SCHEDULE', 'OVERDUE'])

/** A scheduled event not yet recorded: no visit date. */
export const isScheduled = (event: PersonEvent) =>
    event.occurredAt === undefined && UNDATED.has(event.status)

/** A form she has had: it has a visit date and is not only scheduled. */
const isRecorded = (event: PersonEvent) =>
    event.occurredAt !== undefined && !UNDATED.has(event.status)

/**
 * The stages she can write, in one list: her scheduled forms soonest first, then the programmes she has recorded forms in, then
 * the rest, each by programme name and stage order. A scheduled form is offered only at its own clinic, `orgUnitId`,
 * since recording it keeps its org unit. `offerStage` keeps a stage it rejects out. Without an active enrolment a stage comes with none: adding it enrols her.
 */
export const addableStages = (
    programs: readonly VisitProgram[],
    record: PersonRecord,
    orgUnitId: string,
    offerStage?: (stage: {
        programId: string
        programStageId: string
    }) => boolean
): AddableStage[] => {
    const offered: AddableStage[] = []
    for (const program of programs) {
        const own = record.enrollments.filter((e) => e.program === program.id)
        const active = own.find((e) => e.status === 'ACTIVE')
        const writable = program.stages.filter(
            (stage) =>
                stage.canWrite &&
                (offerStage?.({
                    programId: program.id,
                    programStageId: stage.id,
                }) ??
                    true)
        )
        if (active === undefined) {
            if (
                program.canEnroll &&
                !(program.onlyEnrollOnce && own.length > 0)
            ) {
                offered.push(
                    ...writable.map((stage) => ({
                        program,
                        stage,
                    }))
                )
            }
            continue
        }
        const events = record.events.filter(
            (event) => event.enrollment === active.enrollment
        )
        for (const stage of writable) {
            const ofStage = events.filter((e) => e.programStage === stage.id)
            for (const scheduledEvent of ofStage.filter(
                (e) => isScheduled(e) && e.orgUnit === orgUnitId
            )) {
                offered.push({
                    program,
                    stage,
                    scheduledEvent,
                    enrollment: active,
                })
            }
            // A stage that is not repeatable takes one event, whatever it holds.
            if (stage.repeatable || ofStage.length === 0) {
                offered.push({ program, stage, enrollment: active })
            }
        }
    }
    const rank = ({ program, scheduledEvent }: AddableStage) => {
        if (scheduledEvent !== undefined) {
            return 0
        }
        // Had before: a recorded form, not one she is only scheduled for.
        return record.events.some(
            (event) => event.program === program.id && isRecorded(event)
        )
            ? 1
            : 2
    }
    return offered.sort(
        (a, b) =>
            rank(a) - rank(b) ||
            (a.scheduledEvent?.scheduledAt ?? '').localeCompare(
                b.scheduledEvent?.scheduledAt ?? ''
            ) ||
            a.program.name.localeCompare(b.program.name) ||
            a.program.stages.indexOf(a.stage) -
                b.program.stages.indexOf(b.stage)
    )
}

/** Her scheduled events by id, as `addScheduled` adds them: not through `offerStage`, since a booked visit is the host's call. */
export const scheduledById = (
    programs: readonly VisitProgram[],
    record: PersonRecord,
    orgUnitId: string
): ReadonlyMap<string, AddableStage> =>
    new Map(
        addableStages(programs, record, orgUnitId).flatMap((stage) =>
            stage.scheduledEvent === undefined
                ? []
                : [[stage.scheduledEvent.event, stage] as const]
        )
    )
