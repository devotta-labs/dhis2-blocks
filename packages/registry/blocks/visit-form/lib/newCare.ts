import i18n from '@dhis2/d2-i18n'
import type { Dhis2Calendar } from '@/components/dhis2-value-display'
import { newEnrollment } from './enrollment'
import { INCIDENT } from './trackerEntry'
import type { NewCare } from './trackerEntry'

/** What a new enrolment still needs, by `<programme id>/<field id>`. */
export const newCareProblems = (newCare: ReadonlyMap<string, NewCare>) => {
    const problems = new Map<string, string>()
    for (const { program, missing, values } of newCare.values()) {
        const asked = [
            ...(program.displayIncidentDate ? [INCIDENT] : []),
            ...missing.map(({ id }) => id),
        ]
        for (const id of asked) {
            if (!values[id]) {
                problems.set(`${program.id}/${id}`, i18n.t('Required'))
            }
        }
    }
    return problems
}

/** The enrolment a new care starts, dated by the visit and, when the programme shows one, the incident date typed. */
export const careEnrollment = (
    { program, values, enrollmentId, eventIds }: NewCare,
    visit: {
        trackedEntity: string
        orgUnit: string
        date: string
        calendar?: Dhis2Calendar
        /** The stages the visit records: they are not scheduled as well. */
        recordedStageIds: readonly string[]
    }
) => {
    const { [INCIDENT]: incident, ...attributes } = values
    return newEnrollment({
        program,
        recordedStageIds: visit.recordedStageIds,
        trackedEntity: visit.trackedEntity,
        orgUnit: visit.orgUnit,
        enrolledAt: visit.date,
        // Without an incident date shown, the visit date is the incident date.
        occurredAt:
            program.displayIncidentDate && incident ? incident : visit.date,
        attributes,
        calendar: visit.calendar,
        enrollmentId,
        eventIds,
    })
}
