import {
    useVisitFormEnrollments,
    useVisitFormVisit,
} from '@/components/visit-form'
import { useNextVisitsContext } from './context'
import { NextVisitsRow } from './NextVisitsRow'

/** One row per programme of the schedule, in its order, that she is in or the visit starts, and the clinic offers. */
export const NextVisitsList = () => {
    const { schedule } = useNextVisitsContext()
    const enrollments = useVisitFormEnrollments()
    const { programs } = useVisitFormVisit()
    const rows = schedule.programs.filter(
        ({ programId }) =>
            enrollments.has(programId) &&
            programs.some(({ id }) => id === programId)
    )
    if (rows.length === 0) {
        return null
    }
    return (
        <div className="flex flex-col">
            {rows.map((program) => (
                <NextVisitsRow key={program.programId} program={program} />
            ))}
        </div>
    )
}
