import type { PersonRecord, VisitProgram } from './types'
import { createVisitFormClient, type DataEngineLike } from './client'
import { personRecordQueryOptions, visitProgramsQueryOptions } from './queries'

// SAFETY: the options are called outside React Query, which only reads `signal` from the context.
const run = <T>(options: { queryFn?: unknown }) =>
    (options.queryFn as (c: { signal: AbortSignal }) => Promise<T>)({
        signal: new AbortController().signal,
    })

describe('visitProgramsQueryOptions', () => {
    it('asks for registration programmes at the org unit', async () => {
        const query = vi
            .fn<DataEngineLike['query']>()
            .mockResolvedValue({ visitFormResource: { programs: [] } })

        const programs = await run<VisitProgram[]>(
            visitProgramsQueryOptions(createVisitFormClient({ query }), 'OU1')
        )

        expect(programs).toEqual([])
        const [request] = Object.values(query.mock.calls[0]?.[0] ?? {})
        expect(request).toMatchObject({
            resource: 'programs',
            params: {
                filter: [
                    'programType:eq:WITH_REGISTRATION',
                    'organisationUnits.id:eq:OU1',
                ],
                paging: false,
            },
        })
    })
})

describe('personRecordQueryOptions', () => {
    const person = {
        trackedEntity: 'TE1',
        trackedEntityType: 'T1',
        attributes: [{ attribute: 'A1', value: 'x' }],
        enrollments: [
            { enrollment: 'en1', program: 'p1', status: 'COMPLETED' },
            { enrollment: 'en2', program: 'p1', status: 'ACTIVE' },
            {
                enrollment: 'en3',
                program: 'p2',
                status: 'ACTIVE',
                orgUnit: 'ou1',
                enrolledAt: '2026-01-02T00:00:00.000',
                occurredAt: '2026-01-01T00:00:00.000',
                completedAt: '2026-03-01T10:00:00.000',
                updatedAt: '2026-03-01T10:00:00.000',
                notes: [
                    {
                        note: 'n1',
                        value: 'Referred',
                        storedAt: '2026-01-02T09:00:00.000',
                        storedBy: 'nurse',
                        createdBy: { username: 'nurse', displayName: 'Ada N' },
                    },
                ],
            },
        ],
    }
    const engine = () =>
        vi.fn<DataEngineLike['query']>().mockImplementation(async (q) => {
            const request = Object.values(q)[0]
            if (request?.resource === 'tracker/trackedEntities') {
                return { visitFormResource: person }
            }
            const program = String(request?.params?.program)
            return {
                visitFormResource: {
                    events: [
                        {
                            event: `e-${program}`,
                            status: 'COMPLETED',
                            programStage: 'S1',
                            occurredAt: '2026-02-01T09:00:00.000',
                            completedBy: 'nurse',
                            createdAt: '2026-02-01T09:05:00.000',
                            updatedAt: '2026-02-01T09:06:00.000',
                            dataValues: [],
                            notes: [{ note: `n-${program}`, value: 'Ok' }],
                        },
                    ],
                },
            }
        })

    it('is the person, then one events request per programme she is enrolled in', async () => {
        const query = engine()

        const record = await run<PersonRecord>(
            personRecordQueryOptions(createVisitFormClient({ query }), 'TE1')
        )

        expect(
            query.mock.calls.map(
                ([q]) => Object.values(q)[0]?.params?.program ?? 'person'
            )
        ).toEqual(['person', 'p1', 'p2'])
        expect(record).toMatchObject({
            trackedEntity: 'TE1',
            events: [
                { event: 'e-p1', program: 'p1' },
                { event: 'e-p2', program: 'p2' },
            ],
        })
    })

    it("asks for and keeps what the person's timeline and observations show", async () => {
        const query = engine()

        const record = await run<PersonRecord>(
            personRecordQueryOptions(createVisitFormClient({ query }), 'TE1')
        )

        const [person, events] = query.mock.calls.map(
            ([q]) => Object.values(q)[0]?.params?.fields
        )
        expect(person).toContain(
            'notes[note,value,storedAt,storedBy,createdBy]'
        )
        expect(person).toContain('completedAt,updatedAt')
        // Sending an enrolment again needs its org unit.
        expect(person).toContain('enrollments[enrollment,program,orgUnit,')
        expect(events).toContain('completedBy,createdAt,updatedAt')
        expect(events).toContain(
            'notes[note,value,storedAt,storedBy,createdBy]'
        )
        expect(record.enrollments[2]).toEqual({
            enrollment: 'en3',
            program: 'p2',
            status: 'ACTIVE',
            orgUnit: 'ou1',
            enrolledAt: '2026-01-02T00:00:00.000',
            occurredAt: '2026-01-01T00:00:00.000',
            completedAt: '2026-03-01T10:00:00.000',
            updatedAt: '2026-03-01T10:00:00.000',
            notes: [
                {
                    note: 'n1',
                    value: 'Referred',
                    storedAt: '2026-01-02T09:00:00.000',
                    storedBy: 'nurse',
                    createdBy: { username: 'nurse', displayName: 'Ada N' },
                },
            ],
        })
        expect(record.events[0]).toMatchObject({
            completedBy: 'nurse',
            createdAt: '2026-02-01T09:05:00.000',
            updatedAt: '2026-02-01T09:06:00.000',
            notes: [{ note: 'n-p1', value: 'Ok' }],
        })
    })

    it('keeps the newest events of each programme', async () => {
        const query = engine()

        await run<PersonRecord>(
            personRecordQueryOptions(createVisitFormClient({ query }), 'TE1')
        )

        expect(Object.values(query.mock.calls[1]?.[0] ?? {})[0]).toMatchObject({
            params: { order: 'occurredAt:desc' },
        })
    })

    it('keeps the rest of her when one programme cannot be read, and names it', async () => {
        const working = engine()
        const query = vi
            .fn<DataEngineLike['query']>()
            .mockImplementation(async (q) => {
                if (Object.values(q)[0]?.params?.program === 'p1') {
                    throw new Error('Forbidden')
                }
                return working(q)
            })

        const record = await run<PersonRecord>(
            personRecordQueryOptions(createVisitFormClient({ query }), 'TE1')
        )

        expect(record.unavailable).toEqual(['p1'])
        expect(record.truncated).toEqual([])
        expect(record.events.map(({ event }) => event)).toEqual(['e-p2'])
    })

    it('keeps the newest 1000 events of a programme that has more, and names it', async () => {
        const query = vi
            .fn<DataEngineLike['query']>()
            .mockImplementation(async (q) => {
                const request = Object.values(q)[0]
                if (request?.resource === 'tracker/trackedEntities') {
                    return { visitFormResource: person }
                }
                const program = String(request?.params?.program)
                const count = program === 'p1' ? 1001 : 2
                return {
                    visitFormResource: {
                        events: Array.from({ length: count }, (_, index) => ({
                            event: `${program}-${index}`,
                            status: 'ACTIVE',
                            programStage: 'S1',
                            dataValues: [],
                        })),
                    },
                }
            })

        const record = await run<PersonRecord>(
            personRecordQueryOptions(createVisitFormClient({ query }), 'TE1')
        )

        expect(Object.values(query.mock.calls[1]?.[0] ?? {})[0]).toMatchObject({
            params: { pageSize: 1001 },
        })
        expect(record.truncated).toEqual(['p1'])
        expect(record.unavailable).toEqual([])
        const ofP1 = record.events.filter(({ program }) => program === 'p1')
        expect(ofP1).toHaveLength(1000)
        expect(ofP1.at(-1)?.event).toBe('p1-999')
    })
})
