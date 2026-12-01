import { generateUid } from '@/components/event-form'
import type { PersonRecord, VisitProgram } from '../api/types'
import type { TrackerEntry } from './trackerEntry'
import { addableStages } from './addable'
import type { AddableStage } from './addable'
import { visitOf } from './visit'

export const entryOf = ({
    program,
    stage,
    scheduledEvent,
    enrollment,
}: AddableStage): TrackerEntry => ({
    key: scheduledEvent?.event ?? generateUid(),
    program,
    stage,
    eventId: scheduledEvent?.event,
    enrollmentId: enrollment?.enrollment,
    saved: false,
    open: true,
})

/** The visit's stored forms, collapsed, and the scheduled form the host asked for. */
export const openingEntries = (
    {
        programs,
        record,
    }: { programs: readonly VisitProgram[]; record: PersonRecord },
    orgUnitId: string,
    date: string,
    addEventId: string | undefined
): TrackerEntry[] => {
    const stored = visitOf(record.events, orgUnitId, date).flatMap((event) => {
        const program = programs.find(({ id }) => id === event.program)
        const stage = program?.stages.find(
            ({ id }) => id === event.programStage
        )
        return program === undefined || stage === undefined
            ? []
            : [
                  {
                      key: event.event,
                      program,
                      stage,
                      eventId: event.event,
                      enrollmentId: event.enrollment || undefined,
                      saved: true,
                      occurredAt: event.occurredAt?.slice(0, 10),
                      open: event.event === addEventId,
                  },
              ]
    })
    const scheduled = addableStages(programs, record, orgUnitId).find(
        ({ scheduledEvent }) =>
            scheduledEvent !== undefined && scheduledEvent.event === addEventId
    )
    return scheduled === undefined ? stored : [...stored, entryOf(scheduled)]
}
