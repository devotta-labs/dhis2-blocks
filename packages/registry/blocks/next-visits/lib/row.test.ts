import { describe, expect, it } from 'vitest'
import type { PersonRecord, VisitProgram } from '@/components/visit-form'
import type { OnRequestStep, SequenceStep } from '@/components/visit-schedule'
import { rowOf } from './row'

const step: SequenceStep = {
    programStageId: 'stageA00001',
    label: 'ANC contact 5',
    anchor: { from: 'enrollmentDate' },
    after: { days: 238 },
    reason: '34 weeks',
}
const asked: OnRequestStep = {
    programStageId: 'stageA00001',
    label: 'Check-up follow-up',
    reason: 'Asked for',
}
const stage = (id: string, canWrite = true) => ({
    id,
    name: id,
    repeatable: true,
    autoGenerateEvent: false,
    minDaysFromStart: 0,
    generatedByEnrollmentDate: false,
    canWrite,
})
const program = (writable = true) =>
    ({
        id: 'prog0000001',
        name: 'Pregnancy care',
        trackedEntityType: 'tet00000001',
        onlyEnrollOnce: false,
        displayIncidentDate: false,
        canEnroll: true,
        stages: [stage('stageA00001', writable), stage('stageB00001', false)],
        attributes: [],
    }) satisfies VisitProgram
const record = (orgUnit: string | null = 'clinic00001') =>
    ({
        trackedEntity: 'person00001',
        trackedEntityType: 'tet00000001',
        attributes: [],
        enrollments: [
            {
                enrollment: 'enrol000001',
                program: 'prog0000001',
                orgUnit: orgUnit ?? undefined,
                status: 'ACTIVE',
                enrolledAt: '2026-01-01',
            },
        ],
        events: [],
        unavailable: [],
        truncated: [],
    }) satisfies PersonRecord
const enrollment = {
    enrollmentId: 'enrol000001',
    starting: false,
    isNew: false,
}
const booking = (
    eventId: string,
    scheduledAt: string,
    extra: { programStageId?: string; auto?: boolean } = {}
) => ({
    eventId,
    programStageId: 'stageA00001',
    scheduledAt,
    auto: false,
    addable: true,
    ...extra,
})
const suggested = {
    kind: 'suggested' as const,
    step,
    date: '2026-12-01',
    reason: '34 weeks',
}
const base = {
    open: [],
    program: program(),
    enrollment,
    record: record(),
    offerClose: true,
}

describe('rowOf', () => {
    it("a booking in the step's stage makes it booked, with the suggestion's reason", () => {
        const b = booking('ev000000001', '2026-12-03')
        expect(rowOf({ ...base, result: suggested, open: [b] })).toEqual({
            kind: 'booked',
            step,
            booking: b,
            reason: '34 weeks',
        })
    })

    it('an onRequest result with a booking is booked with the step reason', () => {
        const b = booking('ev000000001', '2026-12-03')
        expect(
            rowOf({
                ...base,
                result: { kind: 'onRequest', step: asked },
                open: [b],
            })
        ).toMatchObject({ kind: 'booked', reason: 'Asked for' })
    })

    it('a booking in another stage is left alone', () => {
        const b = booking('ev000000001', '2026-12-03', {
            programStageId: 'stageB00001',
        })
        expect(rowOf({ ...base, result: suggested, open: [b] })).toEqual({
            ...suggested,
        })
    })

    it('the soonest of two bookings in the stage is the one', () => {
        const late = booking('ev000000001', '2026-12-09')
        const soon = booking('ev000000002', '2026-12-03')
        expect(
            rowOf({ ...base, result: suggested, open: [late, soon] })
        ).toMatchObject({ kind: 'booked', booking: soon })
    })

    it("a starting enrolment's own booking takes the suggestion", () => {
        const auto = booking('ev000000001', '2026-11-20', { auto: true })
        expect(
            rowOf({
                ...base,
                result: suggested,
                open: [auto],
                enrollment: { ...enrollment, starting: true, isNew: true },
            })
        ).toEqual({ ...suggested, auto })
    })

    it('waiting, onRequest and nothingNext pass through', () => {
        expect(rowOf({ ...base, result: { kind: 'waiting', step } })).toEqual({
            kind: 'waiting',
            step,
        })
        expect(
            rowOf({ ...base, result: { kind: 'onRequest', step: asked } })
        ).toEqual({ kind: 'onRequest', step: asked })
        expect(rowOf({ ...base, result: { kind: 'nothingNext' } })).toEqual({
            kind: 'nothingNext',
            closable: true,
        })
    })

    it('closable only for an enrolment she is in, with an orgUnit and offerClose', () => {
        const nothing = { kind: 'nothingNext' as const }
        const closable = (over: Partial<typeof base>) =>
            rowOf({ ...base, ...over, result: nothing })
        expect(closable({ offerClose: false })).toEqual({
            kind: 'nothingNext',
            closable: false,
        })
        expect(
            closable({
                enrollment: { ...enrollment, starting: true, isNew: true },
            })
        ).toEqual({ kind: 'nothingNext', closable: false })
        expect(closable({ record: record(null) })).toEqual({
            kind: 'nothingNext',
            closable: false,
        })
    })

    it('no close over a booking she cannot write', () => {
        const other = booking('ev000000001', '2026-12-03', {
            programStageId: 'stageB00001',
        })
        expect(
            rowOf({ ...base, result: { kind: 'nothingNext' }, open: [other] })
        ).toEqual({ kind: 'nothingNext', closable: false })
    })

    it('no row for a stage she cannot write', () => {
        expect(
            rowOf({ ...base, result: suggested, program: program(false) })
        ).toBeUndefined()
    })

    it('an auto booking rides on waiting and onRequest rows too', () => {
        const auto = booking('ev000000001', '2026-11-20', { auto: true })
        expect(
            rowOf({ ...base, result: { kind: 'waiting', step }, open: [auto] })
        ).toEqual({ kind: 'waiting', step, auto })
        expect(
            rowOf({
                ...base,
                result: { kind: 'onRequest', step: asked },
                open: [auto],
            })
        ).toEqual({ kind: 'onRequest', step: asked, auto })
    })
})
