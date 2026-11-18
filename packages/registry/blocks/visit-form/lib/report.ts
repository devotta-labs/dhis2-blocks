import { unplacedErrors } from '@/components/event-form'
import type { ImportReport } from '@/components/event-form'
import type { VisitAttribute } from '../api/types'

type ErrorReport = ImportReport['validationReport']['errorReports'][number]

export interface SplitReport {
    byEvent: Map<string, ImportReport>
    rest: ImportReport
}

/** An import report divided by owner: each event gets the errors keyed by its uid, `rest` the others (enrolment, person, none). */
export const splitReport = (
    report: ImportReport,
    eventIds: readonly string[]
): SplitReport => {
    const of = (
        errorReports: ImportReport['validationReport']['errorReports']
    ) => ({
        ...report,
        validationReport: { ...report.validationReport, errorReports },
    })
    return {
        byEvent: new Map(
            eventIds.map((id) => [
                id,
                of(
                    report.validationReport.errorReports.filter(
                        ({ uid }) => uid === id
                    )
                ),
            ])
        ),
        rest: of(unplacedErrors(report, eventIds)),
    }
}

const ID_TOKEN = /(?<![A-Za-z0-9])[A-Za-z][A-Za-z0-9]{10}(?![A-Za-z0-9])/g

/**
 * Errors of new enrolments on the attributes their forms ask for, by `<programme id>/<attribute id>`, with the
 * attribute's id read as its name; `rest` are the errors that name none.
 */
export const placeEnrollmentErrors = (
    errors: readonly ErrorReport[],
    enrolments: readonly {
        enrollmentId: string
        programId: string
        asked: readonly VisitAttribute[]
    }[]
) => {
    const fields = new Map<string, string>()
    const rest: ErrorReport[] = []
    for (const error of errors) {
        const own = enrolments.find(
            ({ enrollmentId }) => enrollmentId === error.uid
        )
        const named = [...(error.args ?? []), error.message]
            .flatMap((text) => text.match(ID_TOKEN) ?? [])
            .map((token) => own?.asked.find(({ id }) => id === token))
            .find((attribute) => attribute !== undefined)
        if (own === undefined || named === undefined) {
            rest.push(error)
        } else {
            fields.set(
                `${own.programId}/${named.id}`,
                error.message.replace(ID_TOKEN, (token) =>
                    token === named.id ? named.name : token
                )
            )
        }
    }
    return { fields, rest }
}
