import type { TrackerEventPayload } from '@/components/event-form'
import type {
    ScheduledEventPayload,
    TrackerEnrollmentPayload,
} from './enrollment'
import { mergeById } from './merge'
import type { VisitImportBody } from './payload'

const enrolment: TrackerEnrollmentPayload = {
    enrollment: 'enrol000001',
    trackedEntity: 'person00001',
    program: 'prog0000001',
    orgUnit: 'clinic00001',
    enrolledAt: '2026-11-16',
    occurredAt: '2026-11-16',
    status: 'ACTIVE',
    attributes: [],
}
const contact2: ScheduledEventPayload = {
    event: 'sched000001',
    program: 'prog0000001',
    programStage: 'stgContact2',
    enrollment: 'enrol000001',
    orgUnit: 'clinic00001',
    status: 'SCHEDULE',
    scheduledAt: '2026-11-23',
    dataValues: [],
}
const booking: TrackerEventPayload = {
    event: 'ev000000001',
    program: 'prog0000001',
    programStage: 'stgBooking1',
    orgUnit: 'clinic00001',
    occurredAt: '2026-11-16',
    status: 'ACTIVE',
    dataValues: [{ dataElement: 'deWeight001', value: '60' }],
}
const visit: VisitImportBody = {
    enrollments: [enrolment],
    events: [contact2, booking],
}

describe('mergeById', () => {
    it('appends objects with new ids', () => {
        const next: ScheduledEventPayload = {
            ...contact2,
            event: 'sched000002',
        }
        const other = { ...enrolment, enrollment: 'enrol000002' }
        expect(
            mergeById(visit, [{ events: [next] }, { enrollments: [other] }])
        ).toEqual({
            enrollments: [enrolment, other],
            events: [contact2, booking, next],
        })
    })

    it("lays a contribution's fields over the visit's event with the same id", () => {
        const { events } = mergeById(visit, [
            {
                events: [
                    {
                        event: 'sched000001',
                        program: 'prog0000001',
                        programStage: 'stgContact2',
                        orgUnit: 'clinic00001',
                        status: 'SCHEDULE',
                        scheduledAt: '2026-12-01',
                        dataValues: [],
                    },
                ],
            },
        ])
        expect(events).toEqual([
            // The visit's enrolment stays; the moved date wins.
            { ...contact2, scheduledAt: '2026-12-01' },
            booking,
        ])
    })

    it("lays a contribution's fields over the visit's enrolment with the same id", () => {
        const { enrollments } = mergeById(visit, [
            { enrollments: [{ ...enrolment, status: 'COMPLETED' }] },
        ])
        expect(enrollments).toEqual([{ ...enrolment, status: 'COMPLETED' }])
    })

    it("leaves the visit's field where a contribution's is undefined", () => {
        const { enrollments } = mergeById(visit, [
            {
                enrollments: [
                    {
                        ...enrolment,
                        status: 'COMPLETED',
                        occurredAt: undefined,
                        attributes: undefined,
                    },
                ],
            },
        ])
        expect(enrollments).toEqual([{ ...enrolment, status: 'COMPLETED' }])
    })

    it('sends no id twice, a later contribution winning', () => {
        const moved = (scheduledAt: string): ScheduledEventPayload => ({
            ...contact2,
            scheduledAt,
        })
        const { events } = mergeById(visit, [
            { events: [moved('2026-12-01')] },
            { events: [moved('2026-12-08'), booking] },
        ])
        expect(events.map(({ event }) => event)).toEqual([
            'sched000001',
            'ev000000001',
        ])
        expect(events[0]).toMatchObject({ scheduledAt: '2026-12-08' })
    })

    it('leaves out enrolments when there are none', () => {
        expect(mergeById({ events: [booking] }, [{}])).toEqual({
            events: [booking],
        })
    })
})
