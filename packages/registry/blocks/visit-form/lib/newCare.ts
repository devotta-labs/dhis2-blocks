import i18n from '@dhis2/d2-i18n'
import { INCIDENT } from '../ui/context'
import type { NewCare } from '../ui/context'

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
