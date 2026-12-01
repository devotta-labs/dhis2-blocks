import { openDhis2TestServer } from '../../../test/dhis2-server.test-utils'
import type { PersonRecord, VisitProgram } from './types'
import { createVisitFormClient } from './client'
import type { DataEngineLike } from './client'
import { personRecordQueryOptions, visitProgramsQueryOptions } from './queries'

// SAFETY: the options are called outside React Query, which only reads `signal` from the context.
const run = <T>(options: { queryFn?: unknown }) =>
    (options.queryFn as (c: { signal: AbortSignal }) => Promise<T>)({
        signal: new AbortController().signal,
    })

const serveVisitApi = async (respond: (url: URL) => Response | undefined) => {
    const requests: URL[] = []
    const { engine } = await openDhis2TestServer((url) => {
        requests.push(url)
        return respond(url)
    })
    return {
        client: createVisitFormClient({
            query: (query, options) =>
                // SAFETY: the visit form's query is app-runtime's data-query shape, and the client validates every response with its schema.
                engine.query(
                    query as Parameters<typeof engine.query>[0],
                    options
                ) as ReturnType<DataEngineLike['query']>,
        }),
        requests,
    }
}

const resourceOf = (url: URL) => url.pathname.replace(/^\/api\/(\d+\/)?/, '')

describe('visitProgramsQueryOptions', () => {
    it('asks for registration programmes at the org unit', async () => {
        const { client, requests } = await serveVisitApi((url) =>
            resourceOf(url) === 'programs'
                ? Response.json({ programs: [] })
                : undefined
        )

        const programs = await run<VisitProgram[]>(
            visitProgramsQueryOptions(client, 'OU1')
        )

        expect(programs).toEqual([])
        expect(requests).toHaveLength(1)
        expect(requests[0]?.searchParams.getAll('filter')).toEqual([
            'programType:eq:WITH_REGISTRATION',
            'organisationUnits.id:eq:OU1',
        ])
        expect(requests[0]?.searchParams.get('paging')).toBe('false')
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
    const eventsOf = (program: string) => ({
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
    })
    const serveHer = (
        events: (program: string) => Response = (program) =>
            Response.json(eventsOf(program))
    ) =>
        serveVisitApi((url) => {
            const resource = resourceOf(url)
            if (resource === 'tracker/trackedEntities/TE1') {
                return Response.json(person)
            }
            return resource === 'tracker/events'
                ? events(url.searchParams.get('program') ?? '')
                : undefined
        })
    const eventRequests = (requests: readonly URL[]) =>
        requests
            .filter((url) => resourceOf(url) === 'tracker/events')
            .toSorted((a, b) =>
                (a.searchParams.get('program') ?? '').localeCompare(
                    b.searchParams.get('program') ?? ''
                )
            )

    it('is the person, then one events request per programme she is enrolled in', async () => {
        const { client, requests } = await serveHer()

        const record = await run<PersonRecord>(
            personRecordQueryOptions(client, 'TE1')
        )

        expect(requests.map(resourceOf)[0]).toBe('tracker/trackedEntities/TE1')
        expect(
            eventRequests(requests).map((url) =>
                url.searchParams.get('program')
            )
        ).toEqual(['p1', 'p2'])
        expect(requests).toHaveLength(3)
        expect(record).toMatchObject({
            trackedEntity: 'TE1',
            events: [
                { event: 'e-p1', program: 'p1' },
                { event: 'e-p2', program: 'p2' },
            ],
        })
    })

    it("asks for and keeps what the person's timeline and observations show", async () => {
        const { client, requests } = await serveHer()

        const record = await run<PersonRecord>(
            personRecordQueryOptions(client, 'TE1')
        )

        const personFields = requests[0]?.searchParams.get('fields')
        const eventFields =
            eventRequests(requests)[0]?.searchParams.get('fields')
        expect(personFields).toContain(
            'notes[note,value,storedAt,storedBy,createdBy]'
        )
        expect(personFields).toContain('completedAt,updatedAt')
        expect(personFields).toContain(
            'enrollments[enrollment,program,orgUnit,'
        )
        expect(eventFields).toContain('completedBy,createdAt,updatedAt')
        expect(eventFields).toContain(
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
        const { client, requests } = await serveHer()

        await run<PersonRecord>(personRecordQueryOptions(client, 'TE1'))

        expect(eventRequests(requests)[0]?.searchParams.get('order')).toBe(
            'occurredAt:desc'
        )
    })

    it('keeps the rest of her when one programme cannot be read, and names it', async () => {
        const { client } = await serveHer((program) =>
            program === 'p1'
                ? Response.json(
                      { httpStatusCode: 403, message: 'Forbidden' },
                      { status: 403 }
                  )
                : Response.json(eventsOf(program))
        )

        const record = await run<PersonRecord>(
            personRecordQueryOptions(client, 'TE1')
        )

        expect(record.unavailable).toEqual(['p1'])
        expect(record.truncated).toEqual([])
        expect(record.events.map(({ event }) => event)).toEqual(['e-p2'])
    })

    it('keeps the newest 1000 events of a programme that has more, and names it', async () => {
        const { client, requests } = await serveHer((program) =>
            Response.json({
                events: Array.from(
                    { length: program === 'p1' ? 1001 : 2 },
                    (_, index) => ({
                        event: `${program}-${index}`,
                        status: 'ACTIVE',
                        programStage: 'S1',
                        dataValues: [],
                    })
                ),
            })
        )

        const record = await run<PersonRecord>(
            personRecordQueryOptions(client, 'TE1')
        )

        expect(eventRequests(requests)[0]?.searchParams.get('pageSize')).toBe(
            '1001'
        )
        expect(record.truncated).toEqual(['p1'])
        expect(record.unavailable).toEqual([])
        const ofP1 = record.events.filter(({ program }) => program === 'p1')
        expect(ofP1).toHaveLength(1000)
        expect(ofP1.at(-1)?.event).toBe('p1-999')
    })
})
