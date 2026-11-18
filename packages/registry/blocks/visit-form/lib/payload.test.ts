import type { TrackerEventPayload } from '@/components/event-form'
import type { NewEnrollment } from './enrollment'
import { visitPayload } from './payload'

const enrolment: NewEnrollment = {
    enrollment: {
        enrollment: 'enrol000001',
        trackedEntity: 'person00001',
        program: 'prog0000001',
        orgUnit: 'clinic00001',
        enrolledAt: '2026-11-16',
        occurredAt: '2026-11-16',
        status: 'ACTIVE',
        attributes: [],
    },
    scheduled: [
        {
            event: 'sched000001',
            program: 'prog0000001',
            programStage: 'sB',
            orgUnit: 'clinic00001',
            status: 'SCHEDULE',
            scheduledAt: '2026-11-23',
            dataValues: [],
        },
    ],
}
const event: TrackerEventPayload = {
    event: 'ev000000001',
    program: 'prog0000001',
    programStage: 'sA',
    orgUnit: 'clinic00001',
    occurredAt: '2026-11-16',
    status: 'ACTIVE',
    dataValues: [],
}

describe('visitPayload', () => {
    it('is one body with enrolments, scheduled events and events', () => {
        expect(
            visitPayload({ enrollments: [enrolment], events: [event] })
        ).toEqual({
            enrollments: [enrolment.enrollment],
            events: [...enrolment.scheduled, event],
        })
    })
    it('leaves out enrolments when there are none', () => {
        expect(visitPayload({ enrollments: [], events: [event] })).toEqual({
            events: [event],
        })
    })
})
