import type { ImportReport } from '@/components/event-form'
import { placePartErrors, placeRefusal, splitReport } from './report'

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

describe('placeRefusal', () => {
    it("puts a starting enrolment's refused attribute on its field, though a part sent that enrolment too", () => {
        const report: ImportReport = {
            status: 'ERROR',
            validationReport: {
                errorReports: [
                    error('enrol000001', 'Attribute attrPhone01 is not valid'),
                    error('enrol000001', 'Enrolment refused'),
                ],
            },
        }
        const partGot: string[][] = []
        const { keys, fields, lines } = placeRefusal(report, {
            parts: [
                {
                    ids: new Set(['enrol000001']),
                    placeReport: (got) =>
                        partGot.push(
                            got.validationReport.errorReports.map(
                                (e) => e.message
                            )
                        ),
                },
            ],
            eventIds: ['ev000000001'],
            forms: [
                {
                    key: 'ev000000001',
                    eventId: 'ev000000001',
                    programId: 'prog0000001',
                    startsCare: true,
                    placeReport: () => {},
                },
            ],
            enrolments: [
                {
                    enrollmentId: 'enrol000001',
                    programId: 'prog0000001',
                    asked: [
                        {
                            id: 'attrPhone01',
                            name: 'Phone',
                            valueType: 'PHONE_NUMBER',
                            unique: false,
                            searchable: false,
                            mandatory: true,
                            generated: false,
                        },
                    ],
                },
            ],
        })
        expect(fields).toEqual(
            new Map([
                ['prog0000001/attrPhone01', 'Attribute Phone is not valid'],
            ])
        )
        expect(keys).toEqual(['ev000000001'])
        // The part gets only what no field owns.
        expect(partGot).toEqual([['Enrolment refused']])
        expect(lines).toEqual([])
    })
})
