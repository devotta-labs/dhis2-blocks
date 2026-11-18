import { PersonResponseSchema, ProgramsResponseSchema } from './schemas'

describe('visit programme schema', () => {
    it('normalises a programme', () => {
        const [program] = ProgramsResponseSchema.parse({
            programs: [
                {
                    id: 'P1',
                    displayName: 'Antenatal',
                    trackedEntityType: { id: 'T1' },
                    onlyEnrollOnce: true,
                    displayIncidentDate: false,
                    access: { data: { write: true } },
                    programStages: [
                        {
                            id: 'S2',
                            displayName: 'Second',
                            sortOrder: 2,
                            access: { data: { write: false } },
                        },
                        {
                            id: 'S1',
                            displayName: 'First',
                            sortOrder: 1,
                            repeatable: true,
                            minDaysFromStart: 7,
                            access: { data: { write: true } },
                        },
                    ],
                    programTrackedEntityAttributes: [
                        {
                            mandatory: true,
                            searchable: true,
                            trackedEntityAttribute: {
                                id: 'A1',
                                displayName: 'Hospital no',
                                valueType: 'TEXT',
                                unique: true,
                                generated: true,
                            },
                        },
                    ],
                },
            ],
        })

        expect(program?.canEnroll).toBe(true)
        expect(program?.stages.map((s) => [s.id, s.canWrite])).toEqual([
            ['S1', true],
            ['S2', false],
        ])
        expect(program?.stages[0]).toMatchObject({
            repeatable: true,
            minDaysFromStart: 7,
        })
        expect(program?.attributes).toEqual([
            {
                id: 'A1',
                name: 'Hospital no',
                valueType: 'TEXT',
                unique: true,
                searchable: true,
                mandatory: true,
                generated: true,
            },
        ])
    })
})

describe('person schema', () => {
    it('holds her type, and the values her enrolments hold as hers', () => {
        const person = PersonResponseSchema.parse({
            trackedEntity: 'TE1',
            trackedEntityType: 'T1',
            attributes: [{ attribute: 'A1', value: 'Mary' }],
            enrollments: [
                {
                    enrollment: 'E1',
                    program: 'P1',
                    status: 'ACTIVE',
                    attributes: [
                        { attribute: 'A1', value: 'Mary' },
                        { attribute: 'A2', value: '555 0101' },
                    ],
                },
                { enrollment: 'E2', program: 'P2', status: 'COMPLETED' },
            ],
        })

        expect(person.trackedEntityType).toBe('T1')
        expect(person.attributes).toEqual([
            { attribute: 'A1', value: 'Mary' },
            { attribute: 'A2', value: '555 0101' },
        ])
    })
})
