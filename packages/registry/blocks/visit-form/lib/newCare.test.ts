import type { VisitProgram } from '../api/types'
import type { NewCare } from './trackerEntry'
import { newCareProblems } from './newCare'

const program: VisitProgram = {
    id: 'p1',
    name: 'P',
    trackedEntityType: 'type0000001',
    onlyEnrollOnce: false,
    displayIncidentDate: true,
    canEnroll: true,
    stages: [],
    attributes: [],
}
const attribute = (id: string): VisitProgram['attributes'][number] => ({
    id,
    name: id,
    valueType: 'TEXT',
    mandatory: true,
    generated: false,
    unique: false,
    searchable: false,
})

it('asks for the incident date and each missing attribute without a value', () => {
    const care: NewCare = {
        enrollmentId: 'en1',
        eventIds: {},
        program,
        missing: [attribute('a1'), attribute('a2')],
        values: { a2: 'x' },
    }
    expect([...newCareProblems(new Map([['p1', care]])).keys()]).toEqual([
        'p1/incidentDate',
        'p1/a1',
    ])
})
