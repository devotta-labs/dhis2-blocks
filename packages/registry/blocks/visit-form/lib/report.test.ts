import type { ImportReport } from '@/components/event-form'
import { placePartErrors, splitReport } from './report'

const error = (uid: string | undefined, message: string) => ({
    errorCode: 'E1000',
    message,
    uid,
})

describe('splitReport', () => {
    it("sends errors keyed by an event's uid to that event and an enrolment's to rest", () => {
        const report: ImportReport = {
            status: 'ERROR',
            validationReport: {
                errorReports: [
                    error('ev000000001', 'one'),
                    error('enrol000001', 'enrolment'),
                    error('ev000000002', 'two'),
                    error(undefined, 'none'),
                ],
            },
        }
        const { byEvent, rest } = splitReport(report, [
            'ev000000001',
            'ev000000002',
        ])
        expect(
            byEvent
                .get('ev000000001')
                ?.validationReport.errorReports.map((e) => e.message)
        ).toEqual(['one'])
        expect(byEvent.get('ev000000002')?.status).toBe('ERROR')
        expect(
            rest.validationReport.errorReports.map((e) => e.message)
        ).toEqual(['enrolment', 'none'])
    })
})

describe('placePartErrors', () => {
    it("gives each part its objects' errors and leaves the visit the rest", () => {
        const report: ImportReport = {
            status: 'ERROR',
            validationReport: {
                errorReports: [
                    error('evPart00001', 'part'),
                    error('ev000000001', 'form'),
                    error(undefined, 'none'),
                ],
            },
        }
        const placed: string[][] = []
        const place = (got: ImportReport) =>
            placed.push(got.validationReport.errorReports.map((e) => e.message))
        const rest = placePartErrors(report, [
            { ids: new Set(['evPart00001']), placeReport: place },
            { ids: new Set(['enPart00001']), placeReport: place },
        ])
        expect(placed).toEqual([['part'], []])
        expect(
            rest.validationReport.errorReports.map((e) => e.message)
        ).toEqual(['form', 'none'])
    })
})
