import type {
    ScheduleProgram,
    VisitSchedule,
} from '@/components/visit-schedule'
import { dueItems } from './items'
import type { DueEventLike } from './types'

const TODAY = '2026-11-18'

const event = (over: Partial<DueEventLike> = {}) => ({
    event: 'e1',
    program: 'p1',
    programStage: 's1',
    enrollment: 'en1',
    orgUnit: 'ou1',
    status: 'SCHEDULE',
    scheduledAt: '2026-11-20',
    ...over,
})

const record = (events: DueEventLike[], enrollmentStatus = 'ACTIVE') => ({
    events,
    enrollments: [
        { enrollment: 'en1', program: 'p1', status: enrollmentStatus },
    ],
})

const stepsOf = (labels: Record<string, string>) =>
    ({
        programs: Object.entries(labels).map<ScheduleProgram>(
            ([programStageId, label]) => ({
                kind: 'onRequest',
                programId: 'p1',
                step: { programStageId, label, lateAfterDays: 14, reason: '' },
            })
        ),
    }) satisfies VisitSchedule

const SCHEDULE = stepsOf({ s1: 'Check-up' })

const run = (
    events: DueEventLike[],
    extra: Partial<Parameters<typeof dueItems>[0]> = {}
) =>
    dueItems({
        record: record(events),
        today: TODAY,
        calendar: 'gregorian',
        ...extra,
    })

describe('dueItems', () => {
    it('lists open bookings only', () => {
        const items = run([
            event({ event: 'a', status: 'SCHEDULE' }),
            event({ event: 'b', status: 'OVERDUE' }),
            event({ event: 'c', status: 'ACTIVE' }),
            event({ event: 'd', status: 'COMPLETED' }),
            event({ event: 'e', status: 'SKIPPED' }),
            event({ event: 'f', occurredAt: '2026-11-01' }),
            event({ event: 'g', scheduledAt: undefined }),
        ])
        expect(items.map((i) => i.eventId).sort()).toEqual(['a', 'b'])
    })

    it('lists bookings of active enrolments only', () => {
        expect(
            dueItems({
                record: record([event()], 'COMPLETED'),
                today: TODAY,
                calendar: 'gregorian',
            })
        ).toEqual([])
    })

    it('sorts by date, then programme name, then label', () => {
        const schedule = stepsOf({ s1: 'B', s2: 'A', s3: 'C' })
        const names = new Map([
            ['p1', { name: 'Zeta', stages: new Map() }],
            ['p2', { name: 'Alpha', stages: new Map() }],
        ])
        const items = dueItems({
            record: {
                events: [
                    event({ event: 'x', programStage: 's1' }),
                    event({ event: 'y', programStage: 's2' }),
                    event({
                        event: 'z',
                        program: 'p2',
                        programStage: 's3',
                        enrollment: 'en2',
                    }),
                    event({ event: 'w', scheduledAt: '2026-11-19' }),
                ],
                enrollments: [
                    { enrollment: 'en1', program: 'p1', status: 'ACTIVE' },
                    { enrollment: 'en2', program: 'p2', status: 'ACTIVE' },
                ],
            },
            schedule,
            names,
            today: TODAY,
            calendar: 'gregorian',
        })
        expect(items.map((i) => i.eventId)).toEqual(['w', 'z', 'y', 'x'])
    })

    it('dueBy keeps bookings due on or before that day', () => {
        const events = [
            event({ event: 'a', scheduledAt: '2026-11-20' }),
            event({ event: 'b', scheduledAt: '2026-11-21T09:00:00.000' }),
        ]
        expect(
            run(events, { dueBy: '2026-11-20' }).map((i) => i.eventId)
        ).toEqual(['a'])
    })

    it("orgUnitId keeps this clinic's", () => {
        const events = [
            event({ event: 'a' }),
            event({ event: 'b', orgUnit: 'ou2' }),
        ]
        expect(run(events, { orgUnitId: 'ou2' }).map((i) => i.eventId)).toEqual(
            ['b']
        )
    })

    it('exclude leaves those ids out', () => {
        const events = [event({ event: 'a' }), event({ event: 'b' })]
        expect(run(events, { exclude: ['a'] }).map((i) => i.eventId)).toEqual([
            'b',
        ])
    })

    it('labels come from the schedule, else the stage name, else "A booked form"', () => {
        const names = new Map([
            ['p1', { name: 'ANC', stages: new Map([['s2', 'Stage two']]) }],
        ])
        const events = [
            event({ event: 'a', programStage: 's1' }),
            event({ event: 'b', programStage: 's2' }),
            event({ event: 'c', programStage: 's3' }),
        ]
        const by = (extra: Partial<Parameters<typeof dueItems>[0]>) =>
            Object.fromEntries(
                run(events, extra).map((i) => [i.eventId, i.label])
            )
        expect(by({ schedule: SCHEDULE, names })).toEqual({
            a: 'Check-up',
            b: 'Stage two',
            c: 'A booked form',
        })
        expect(by({})).toEqual({
            a: 'A booked form',
            b: 'A booked form',
            c: 'A booked form',
        })
        expect(
            run(events, { names }).find((i) => i.eventId === 'a')?.programName
        ).toBe('ANC')
        expect(
            run(events).find((i) => i.eventId === 'a')?.programName
        ).toBeUndefined()
    })

    it("state and late come from lateness with the step's lateAfterDays, 0 without a step", () => {
        const events = [event({ scheduledAt: '2026-11-12' })]
        expect(run(events, { schedule: SCHEDULE })[0]).toMatchObject({
            state: 'late',
            late: { count: 6, unit: 'day' },
            scheduledAt: '2026-11-12',
        })
        expect(run(events)[0]).toMatchObject({
            state: 'missed',
            late: { count: 6, unit: 'day' },
        })
    })
})
