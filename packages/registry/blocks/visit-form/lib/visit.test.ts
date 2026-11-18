import type { PersonEvent } from '../api/types'
import { hasVisitOn, visitOf } from './visit'

const event = (over: Partial<PersonEvent>): PersonEvent => ({
    event: 'ev000000001',
    program: 'prog0000001',
    programStage: 'stage000001',
    enrollment: 'enrol000001',
    orgUnit: 'clinic00001',
    status: 'ACTIVE',
    occurredAt: '2026-11-16T09:30:00.000',
    dataValues: [],
    ...over,
})

describe('visitOf', () => {
    it('counts an event at the same org unit on the same day', () => {
        const mine = event({})
        expect(visitOf([mine], 'clinic00001', '2026-11-16')).toEqual([mine])
        expect(hasVisitOn([mine], 'clinic00001', '2026-11-16')).toBe(true)
    })
    it('leaves out an event at another org unit', () => {
        expect(
            visitOf(
                [event({ orgUnit: 'other000001' })],
                'clinic00001',
                '2026-11-16'
            )
        ).toEqual([])
    })
    it('leaves out a scheduled event with no occurredAt', () => {
        const scheduled = event({
            occurredAt: undefined,
            status: 'SCHEDULE',
            scheduledAt: '2026-11-16T00:00:00.000',
        })
        expect(hasVisitOn([scheduled], 'clinic00001', '2026-11-16')).toBe(false)
    })
    it('ignores the time of day', () => {
        const late = event({ occurredAt: '2026-11-16T23:59:59.000' })
        const next = event({ occurredAt: '2026-11-17T00:00:00.000' })
        expect(visitOf([late, next], 'clinic00001', '2026-11-16')).toEqual([
            late,
        ])
    })
})
