import { describe, expect, it } from 'vitest'
import type { PersonRecord } from '@/components/visit-form'
import type { SequenceStep } from '@/components/visit-schedule'
import type { NextVisitRow } from './row'
import { rowDirty, rowSends } from './send'

const step: SequenceStep = {
    programStageId: 'stageA00001',
    label: 'ANC contact 5',
    anchor: { from: 'enrollmentDate' },
    after: { days: 238 },
    reason: '34 weeks',
}
const record: PersonRecord = {
    trackedEntity: 'person00001',
    trackedEntityType: 'tet00000001',
    attributes: [],
    enrollments: [
        {
            enrollment: 'enrol000001',
            program: 'prog0000001',
            orgUnit: 'elsewhere01',
            status: 'ACTIVE',
            enrolledAt: '2026-01-01',
            occurredAt: '2026-01-02',
        },
    ],
    events: [
        {
            event: 'ev000000001',
            program: 'prog0000001',
            programStage: 'stageA00001',
            enrollment: 'enrol000001',
            orgUnit: 'elsewhere01',
            status: 'OVERDUE',
            scheduledAt: '2026-11-10',
            dataValues: [{ dataElement: 'de000000001', value: 'x' }],
            notes: [{ note: 'n1', value: 'a note' }],
        },
        {
            event: 'ev000000002',
            program: 'prog0000001',
            programStage: 'stageB00001',
            enrollment: 'enrol000001',
            orgUnit: 'elsewhere01',
            status: 'SCHEDULE',
            scheduledAt: '2026-12-20',
            dataValues: [],
        },
    ],
    unavailable: [],
    truncated: [],
}
const visit = { date: '2026-11-18', orgUnitId: 'clinic00001', record }
const enrollment = {
    enrollmentId: 'enrol000001',
    starting: false,
    isNew: false,
}
const booked = {
    eventId: 'ev000000001',
    programStageId: 'stageA00001',
    scheduledAt: '2026-11-10',
    auto: false,
    addable: true,
}
const base = {
    programId: 'prog0000001',
    newEventId: 'new00000001',
    visit,
    enrollment,
    open: [booked],
}
const suggested: NextVisitRow = {
    kind: 'suggested',
    step,
    date: '2026-12-01',
    reason: '34 weeks',
}
const bookedRow: NextVisitRow = { kind: 'booked', step, booking: booked }
const nothing = { ok: true, events: [], enrollments: [] }

describe('rowSends', () => {
    it('an untouched suggestion sends a new SCHEDULE event under newEventId', () => {
        expect(rowSends({ ...base, row: suggested })).toEqual({
            ok: true,
            events: [
                {
                    event: 'new00000001',
                    program: 'prog0000001',
                    programStage: 'stageA00001',
                    enrollment: 'enrol000001',
                    trackedEntity: 'person00001',
                    orgUnit: 'clinic00001',
                    scheduledAt: '2026-12-01',
                    status: 'SCHEDULE',
                    dataValues: [],
                },
            ],
            enrollments: [],
        })
    })

    it('a date equal to the booked one sends nothing', () => {
        expect(
            rowSends({
                ...base,
                row: bookedRow,
                edit: { date: '2026-11-10' },
            })
        ).toEqual(nothing)
        expect(rowSends({ ...base, row: bookedRow })).toEqual(nothing)
    })

    it('no date sends nothing', () => {
        expect(
            rowSends({
                ...base,
                row: { kind: 'waiting', step },
                edit: { date: '' },
            })
        ).toEqual(nothing)
        expect(
            rowSends({ ...base, row: suggested, edit: { date: '' } })
        ).toEqual(nothing)
    })

    it('a date on or before the visit is not ok', () => {
        for (const date of ['2026-11-18', '2026-11-01']) {
            expect(
                rowSends({ ...base, row: suggested, edit: { date } })
            ).toEqual({ ok: false })
        }
    })

    it('null is not ok', () => {
        expect(
            rowSends({ ...base, row: suggested, edit: { date: null } })
        ).toEqual({ ok: false })
    })

    it('a moved saved booking is sent whole at this clinic', () => {
        expect(
            rowSends({ ...base, row: bookedRow, edit: { date: '2026-12-05' } })
        ).toEqual({
            ok: true,
            events: [
                {
                    event: 'ev000000001',
                    program: 'prog0000001',
                    programStage: 'stageA00001',
                    enrollment: 'enrol000001',
                    orgUnit: 'clinic00001',
                    scheduledAt: '2026-12-05',
                    status: 'SCHEDULE',
                    dataValues: [{ dataElement: 'de000000001', value: 'x' }],
                },
            ],
            enrollments: [],
        })
    })

    it('a moved booking keeps its follow-up, option combo, location and assigned user', () => {
        const held = {
            followUp: true,
            attributeOptionCombo: 'aoc00000001',
            geometry: { type: 'Point', coordinates: [-11.1, 8.4] },
            assignedUser: { uid: 'user0000001' },
        }
        const [stored, ...rest] = record.events
        const kept = {
            ...base,
            visit: {
                ...visit,
                record: {
                    ...record,
                    events: [{ ...stored, ...held }, ...rest],
                },
            },
        }
        const sent = rowSends({
            ...kept,
            row: bookedRow,
            edit: { date: '2026-12-05' },
        })
        expect(sent.ok && sent.events[0]).toMatchObject(held)
    })

    it('an auto booking is laid over by id', () => {
        const auto = { ...booked, eventId: 'auto0000001', auto: true }
        expect(
            rowSends({
                ...base,
                open: [auto],
                row: { ...suggested, auto },
            })
        ).toEqual({
            ok: true,
            events: [
                {
                    event: 'auto0000001',
                    program: 'prog0000001',
                    programStage: 'stageA00001',
                    enrollment: 'enrol000001',
                    orgUnit: 'clinic00001',
                    scheduledAt: '2026-12-01',
                    status: 'SCHEDULE',
                    dataValues: [],
                },
            ],
            enrollments: [],
        })
    })

    it('close sends the enrolment completed on the visit day and skips her open bookings in it', () => {
        const row: NextVisitRow = { kind: 'nothingNext', closable: true }
        const other = {
            ...booked,
            eventId: 'ev000000002',
            programStageId: 'stageB00001',
            scheduledAt: '2026-12-20',
        }
        const result = rowSends({
            ...base,
            row,
            open: [booked, other],
            edit: { close: true },
        })
        expect(result).toMatchObject({
            ok: true,
            enrollments: [
                {
                    enrollment: 'enrol000001',
                    trackedEntity: 'person00001',
                    program: 'prog0000001',
                    orgUnit: 'elsewhere01',
                    enrolledAt: '2026-01-01',
                    occurredAt: '2026-01-02',
                    status: 'COMPLETED',
                    completedAt: '2026-11-18',
                },
            ],
        })
        expect(result).toMatchObject({
            events: [
                {
                    event: 'ev000000001',
                    status: 'SKIPPED',
                    orgUnit: 'clinic00001',
                    scheduledAt: '2026-11-10',
                    dataValues: [{ dataElement: 'de000000001', value: 'x' }],
                },
                { event: 'ev000000002', status: 'SKIPPED' },
            ],
        })
        expect(JSON.stringify(result)).not.toContain('a note')
    })

    it('close is ignored on a row that is not nothing next', () => {
        expect(
            rowSends({ ...base, row: bookedRow, edit: { close: true } })
        ).toEqual(nothing)
        expect(
            rowSends({
                ...base,
                row: { kind: 'nothingNext', closable: false },
                edit: { close: true },
            })
        ).toEqual(nothing)
    })
})

describe('rowSends on an auto booking', () => {
    const auto = { ...booked, eventId: 'auto0000001', auto: true }
    it.each([
        ['waiting', { kind: 'waiting', step, auto }],
        ['onRequest', { kind: 'onRequest', step, auto }],
    ] as const)('%s moves it instead of adding another', (_, row) => {
        const result = rowSends({
            ...base,
            open: [auto],
            row,
            edit: { date: '2026-12-05' },
        })
        expect(result).toMatchObject({
            ok: true,
            events: [{ event: 'auto0000001', scheduledAt: '2026-12-05' }],
        })
        expect(result.ok && result.events).toHaveLength(1)
    })
})

describe('rowDirty', () => {
    it('an untouched suggestion is not dirty', () => {
        expect(rowDirty(suggested)).toBe(false)
        expect(rowDirty(suggested, { date: '2026-12-01' })).toBe(false)
    })

    it('a changed date, or text that is not a date, is dirty', () => {
        expect(rowDirty(suggested, { date: '2026-12-02' })).toBe(true)
        expect(rowDirty(bookedRow, { date: null })).toBe(true)
    })

    it('a date put back to the booked one, or emptied, is not dirty', () => {
        expect(rowDirty(bookedRow, { date: '2026-11-10' })).toBe(false)
        expect(rowDirty(bookedRow, { date: '' })).toBe(false)
    })

    it('asked with no date is not dirty', () => {
        expect(
            rowDirty({ kind: 'onRequest', step }, { asked: true, date: '' })
        ).toBe(false)
        expect(rowDirty({ kind: 'onRequest', step }, { asked: true })).toBe(
            false
        )
    })

    it('close is dirty on a closable nothing-next row only', () => {
        expect(
            rowDirty({ kind: 'nothingNext', closable: true }, { close: true })
        ).toBe(true)
        expect(
            rowDirty({ kind: 'nothingNext', closable: false }, { close: true })
        ).toBe(false)
    })

    it('a date left from an earlier row is not dirty on nothing next', () => {
        const row: NextVisitRow = { kind: 'nothingNext', closable: true }
        expect(rowDirty(row, { date: '2026-12-02' })).toBe(false)
        expect(rowDirty(row, { date: null })).toBe(false)
    })
})
