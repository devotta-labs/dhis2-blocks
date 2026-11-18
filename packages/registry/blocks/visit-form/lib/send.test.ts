import type { NewEnrollment } from './enrollment'
import { visitPayload } from './payload'
import { sendVisit } from './send'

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
    scheduled: [],
}
const parts = {
    enrollments: [enrolment],
    events: [
        {
            event: 'ev000000001',
            program: 'prog0000001',
            programStage: 'sA',
            orgUnit: 'clinic00001',
            occurredAt: '2026-11-16',
            status: 'ACTIVE' as const,
            dataValues: [],
        },
    ],
}
const OK = { status: 'OK', validationReport: { errorReports: [] } }
const refused = {
    status: 'ERROR',
    validationReport: {
        errorReports: [
            { errorCode: 'E1000', message: 'No', uid: 'ev000000001' },
        ],
    },
}

describe('sendVisit', () => {
    it('sends one import', async () => {
        const mutate = vi.fn().mockResolvedValue(OK)
        expect(await sendVisit(mutate, visitPayload(parts))).toEqual({
            ok: true,
        })
        expect(mutate).toHaveBeenCalledExactlyOnceWith(visitPayload(parts))
    })

    it('gives the report of a refused import', async () => {
        const mutate = vi
            .fn()
            .mockRejectedValueOnce(
                Object.assign(new Error('Conflict'), { details: refused })
            )
        expect(await sendVisit(mutate, visitPayload(parts))).toMatchObject({
            ok: false,
            report: refused,
        })
    })

    it('reads a refusal answered as a response', async () => {
        const mutate = vi.fn().mockResolvedValueOnce({ response: refused })
        expect(await sendVisit(mutate, visitPayload(parts))).toMatchObject({
            ok: false,
            report: refused,
        })
    })

    it('gives the reason when there is no report', async () => {
        const mutate = vi.fn().mockRejectedValue(new Error('Offline'))
        expect(await sendVisit(mutate, visitPayload(parts))).toEqual({
            ok: false,
            reason: 'Offline',
        })
    })
})
