import type { PersonEvent, PersonRecord, VisitProgram } from '../api/types'
import { openingEntries } from './entries'

const stage: VisitProgram['stages'][number] = {
    id: 'st1',
    name: 'S',
    repeatable: false,
    autoGenerateEvent: false,
    minDaysFromStart: 0,
    generatedByEnrollmentDate: false,
    canWrite: true,
}
const program: VisitProgram = {
    id: 'p1',
    name: 'P',
    trackedEntityType: 'type0000001',
    onlyEnrollOnce: false,
    displayIncidentDate: false,
    canEnroll: true,
    stages: [stage],
    attributes: [],
}
const event: PersonEvent = {
    event: 'ev1',
    program: 'p1',
    programStage: 'st1',
    enrollment: 'en1',
    orgUnit: 'ou1',
    status: 'ACTIVE',
    occurredAt: '2026-11-16T09:00:00.000',
    dataValues: [],
}
const record: PersonRecord = {
    trackedEntity: 'person00001',
    trackedEntityType: 'type0000001',
    attributes: [],
    enrollments: [
        {
            enrollment: 'en1',
            program: 'p1',
            status: 'ACTIVE',
            enrolledAt: '2026-01-01',
        },
    ],
    events: [event],
    unavailable: [],
    truncated: [],
}
const loaded = { programs: [program], record }

describe('openingEntries', () => {
    it("holds the visit's stored forms, folded", () => {
        const [entry] = openingEntries(loaded, 'ou1', '2026-11-16', undefined)
        expect(entry).toMatchObject({ key: 'ev1', saved: true, open: false })
    })
    it('opens the stored form the host asked for', () => {
        const [entry] = openingEntries(loaded, 'ou1', '2026-11-16', 'ev1')
        expect(entry?.open).toBe(true)
    })
})
