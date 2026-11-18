import type { ImportReport } from '@/components/event-form'
import type { VisitAttribute } from '../api/types'

type ErrorReport = ImportReport['validationReport']['errorReports'][number]

export interface SplitReport {
    byEvent: Map<string, ImportReport>
    rest: ImportReport
}

/** The report with only the errors `keep` takes. */
const reportOf = (
    report: ImportReport,
    keep: (error: ErrorReport) => boolean
): ImportReport => ({
    ...report,
    validationReport: {
        ...report.validationReport,
        errorReports: report.validationReport.errorReports.filter(keep),
    },
})

/** An import report divided by owner: each event gets the errors keyed by its uid, `rest` the others (enrolment, person, none). */
export const splitReport = (
    report: ImportReport,
    eventIds: readonly string[]
): SplitReport => ({
    byEvent: new Map(
        eventIds.map((id) => [id, reportOf(report, ({ uid }) => uid === id)])
    ),
    rest: reportOf(
        report,
        ({ uid }) => uid === undefined || !eventIds.includes(uid)
    ),
})

/**
 * Gives each part the errors on the objects it sent, an empty report when there are none, and returns the report
 * without them: an object a part sent is the part's, even when the visit sent it too.
 */
export const placePartErrors = (
    report: ImportReport,
    parts: readonly {
        ids: ReadonlySet<string>
        placeReport(report: ImportReport): void
    }[]
): ImportReport => {
    for (const { ids, placeReport } of parts) {
        placeReport(
            reportOf(report, ({ uid }) => uid !== undefined && ids.has(uid))
        )
    }
    return reportOf(
        report,
        ({ uid }) => uid === undefined || !parts.some(({ ids }) => ids.has(uid))
    )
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

/**
 * Where a refused import's errors go: a new enrolment's error on a field its form asks for goes on that field, then
 * each part gets those left on its objects, and each sent form those on its event. The rest, a new enrolment's scheduled
 * events' among them, are the visit's to say. Gives the forms to look at by key, the fields' errors and the visit's lines.
 */
export const placeRefusal = (
    report: ImportReport,
    {
        parts,
        eventIds,
        forms,
        enrolments,
    }: {
        parts: Parameters<typeof placePartErrors>[1]
        /** Every event the import sent. */
        eventIds: readonly string[]
        /** The forms sent; `startsCare` for one in a programme she is not in. */
        forms: readonly {
            key: string
            eventId: string
            programId: string
            startsCare: boolean
            placeReport(report: ImportReport): void
        }[]
        enrolments: Parameters<typeof placeEnrollmentErrors>[1]
    }
) => {
    // A field she can fix comes first: a part that sent the same enrolment gets only what no field owns.
    const onCare = placeEnrollmentErrors(
        report.validationReport.errorReports,
        enrolments
    )
    const unfielded = new Set(onCare.rest)
    const split = splitReport(
        placePartErrors(
            reportOf(report, (error) => unfielded.has(error)),
            parts
        ),
        eventIds
    )
    const keys: string[] = []
    const owned = new Set(forms.map(({ eventId }) => eventId))
    // A scheduled event of a new enrolment has no form: its errors are the visit's to say.
    const unowned = [...split.byEvent]
        .filter(([id]) => !owned.has(id))
        .flatMap(([, own]) => own.validationReport.errorReports)
    for (const { key, eventId, placeReport } of forms) {
        const own = split.byEvent.get(eventId)
        if (own !== undefined) {
            placeReport(own)
            if (own.validationReport.errorReports.length > 0) {
                keys.push(key)
            }
        }
    }
    for (const field of onCare.fields.keys()) {
        const holder = forms.find(
            ({ startsCare, programId }) =>
                startsCare && field.startsWith(`${programId}/`)
        )
        if (holder && !keys.includes(holder.key)) {
            keys.push(holder.key)
        }
    }
    return {
        keys,
        fields: onCare.fields,
        lines: [...unowned, ...split.rest.validationReport.errorReports].map(
            ({ message }) => message
        ),
    }
}
