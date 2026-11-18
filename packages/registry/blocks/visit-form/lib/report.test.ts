import type { ImportReport } from '@/components/event-form'
import { splitReport } from './report'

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
