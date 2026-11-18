import type {
    PersonEnrollment,
    PersonEvent,
    PersonRecord,
    VisitProgram,
    VisitStage,
} from '../api/types'
import { addableStages } from './addable'

const CLINIC = 'clinic00001'
const offered = (programs: VisitProgram[], held: PersonRecord) =>
    addableStages(programs, held, CLINIC)

const stage = (id: string, over: Partial<VisitStage> = {}): VisitStage => ({
    id,
    name: id,
    repeatable: false,
    autoGenerateEvent: false,
    minDaysFromStart: 0,
    generatedByEnrollmentDate: false,
    canWrite: true,
    ...over,
})
const program = (
    id: string,
    stages: VisitStage[],
    over: Partial<VisitProgram> = {}
): VisitProgram => ({
    id,
    name: id,
    trackedEntityType: 'type0000001',
    onlyEnrollOnce: false,
    displayIncidentDate: false,
    canEnroll: true,
    stages,
    attributes: [],
    ...over,
})
const enrolment = (
    id: string,
    prog: string,
    status: PersonEnrollment['status'] = 'ACTIVE'
): PersonEnrollment => ({
    enrollment: id,
    program: prog,
    status,
    enrolledAt: '2026-01-01',
})
const event = (over: Partial<PersonEvent>): PersonEvent => ({
    event: 'ev000000001',
    program: 'progA',
    programStage: 'sA',
    enrollment: 'enA',
    orgUnit: 'clinic00001',
    status: 'ACTIVE',
    occurredAt: '2026-02-01T00:00:00.000',
    dataValues: [],
    ...over,
})
const record = (
    enrollments: PersonEnrollment[],
    events: PersonEvent[] = []
): PersonRecord => ({
    trackedEntity: 'person00001',
    trackedEntityType: 'type0000001',
    attributes: [],
    enrollments,
    events,
    unavailable: [],
    truncated: [],
})

describe('addableStages', () => {
    it('puts scheduled events of active enrolments first, soonest first', () => {
        const progA = program('progA', [stage('sA'), stage('sB')])
        const later = event({
            event: 'later000001',
            programStage: 'sB',
            occurredAt: undefined,
            status: 'OVERDUE',
            scheduledAt: '2026-12-01T00:00:00.000',
        })
        const sooner = event({
            event: 'sooner00001',
            programStage: 'sB',
            occurredAt: undefined,
            status: 'SCHEDULE',
            scheduledAt: '2026-11-20T00:00:00.000',
        })
        const result = offered(
            [progA],
            record([enrolment('enA', 'progA')], [later, sooner])
        )
        expect(
            result.map((r) => [r.stage.id, r.scheduledEvent?.event])
        ).toEqual([
            ['sB', 'sooner00001'],
            ['sB', 'later000001'],
            ['sA', undefined],
        ])
        expect(result[2].stage.id).toBe('sA')
    })
    it('offers a repeatable stage of an active enrolment with her enrolment', () => {
        const progA = program('progA', [stage('sA', { repeatable: true })])
        const result = offered(
            [progA],
            record([enrolment('enA', 'progA')], [event({})])
        )
        expect(result.map((r) => r.stage.id)).toEqual(['sA'])
        expect(result[0].enrollment?.enrollment).toBe('enA')
    })
    it('offers a non-repeatable stage of an active enrolment only until it has an event', () => {
        const progA = program('progA', [stage('sA')])
        const active = [enrolment('enA', 'progA')]
        expect(offered([progA], record(active))).toHaveLength(1)
        expect(offered([progA], record(active, [event({})]))).toEqual([])
    })
    it('leaves out stages without write access', () => {
        const progA = program('progA', [
            stage('sA', { canWrite: false }),
            stage('sB'),
        ])
        expect(
            offered([progA], record([enrolment('enA', 'progA')])).map(
                (r) => r.stage.id
            )
        ).toEqual(['sB'])
        expect(offered([progA], record([]))).toHaveLength(1)
    })
    it('offers a programme with no active enrolment she can be enrolled in, with no enrolment', () => {
        const progA = program('progA', [stage('sA')])
        const result = offered(
            [progA],
            record([enrolment('enA', 'progA', 'COMPLETED')])
        )
        expect(result.map((r) => [r.stage.id, r.enrollment])).toEqual([
            ['sA', undefined],
        ])
    })
    it('does not offer onlyEnrollOnce with any earlier enrolment', () => {
        const progA = program('progA', [stage('sA')], { onlyEnrollOnce: true })
        expect(
            offered([progA], record([enrolment('enA', 'progA', 'COMPLETED')]))
        ).toEqual([])
        expect(offered([progA], record([]))).toHaveLength(1)
    })
    it('does not offer a programme she cannot be enrolled in', () => {
        const progA = program('progA', [stage('sA')], { canEnroll: false })
        expect(offered([progA], record([]))).toEqual([])
    })
    it('offers a scheduled form only at the clinic, and no second form of a stage that has one', () => {
        const progA = program('progA', [
            stage('sA'),
            stage('sB', { repeatable: true }),
        ])
        const elsewhere = (id: string, programStage: string) =>
            event({
                event: id,
                programStage,
                orgUnit: 'clinic00002',
                occurredAt: undefined,
                status: 'SCHEDULE',
                scheduledAt: '2026-11-20T00:00:00.000',
            })
        const result = offered(
            [progA],
            record(
                [enrolment('enA', 'progA')],
                [elsewhere('away0000001', 'sA'), elsewhere('away0000002', 'sB')]
            )
        )
        expect(
            result.map((r) => [r.stage.id, r.scheduledEvent?.event])
        ).toEqual([['sB', undefined]])
    })
    it('lists due forms, then programmes she has events in, then the rest, each by programme name and stage order', () => {
        const zebra = program('progZ', [stage('z1'), stage('z2')], {
            name: 'Zebra care',
        })
        const apple = program('progA', [stage('a2'), stage('a1')], {
            name: 'Apple care',
        })
        const mango = program('progM', [stage('m1')], { name: 'Mango care' })
        const kiwi = program('progK', [stage('k1', { repeatable: true })], {
            name: 'Kiwi care',
        })
        const due = event({
            event: 'due00000001',
            program: 'progK',
            programStage: 'k1',
            enrollment: 'enK',
            occurredAt: undefined,
            status: 'SCHEDULE',
            scheduledAt: '2026-11-20T00:00:00.000',
        })
        const result = offered(
            [zebra, apple, mango, kiwi],
            record(
                [
                    enrolment('enZ', 'progZ', 'COMPLETED'),
                    enrolment('enM', 'progM'),
                    enrolment('enK', 'progK'),
                ],
                [
                    event({
                        event: 'zebra000001',
                        program: 'progZ',
                        programStage: 'z1',
                        enrollment: 'enZ',
                    }),
                    event({
                        event: 'kiwi0000001',
                        program: 'progK',
                        programStage: 'k1',
                        enrollment: 'enK',
                    }),
                    due,
                ]
            )
        )
        expect(
            result.map((r) => [r.stage.id, r.scheduledEvent?.event])
        ).toEqual([
            // Due for her.
            ['k1', 'due00000001'],
            // Programmes she has events in: Kiwi care, then Zebra care, enrolling her again.
            ['k1', undefined],
            ['z1', undefined],
            ['z2', undefined],
            // The rest, enrolled or not.
            ['a2', undefined],
            ['a1', undefined],
            ['m1', undefined],
        ])
        expect(result.map((r) => r.enrollment?.enrollment)).toEqual([
            'enK',
            'enK',
            undefined,
            undefined,
            undefined,
            undefined,
            'enM',
        ])
    })
    it('counts only recorded forms as had before, not one she is only scheduled for', () => {
        const apple = program('progA', [stage('a1')], { name: 'Apple care' })
        const kiwi = program('progK', [stage('k1', { repeatable: true })], {
            name: 'Kiwi care',
        })
        const scheduledOnly = (status: string) =>
            event({
                event: `due-${status}`,
                program: 'progK',
                programStage: 'k1',
                enrollment: 'enK',
                orgUnit: 'clinic00002',
                occurredAt: undefined,
                status,
                scheduledAt: '2026-11-20T00:00:00.000',
            })
        const result = offered(
            [kiwi, apple],
            record(
                [enrolment('enK', 'progK')],
                [scheduledOnly('SCHEDULE'), scheduledOnly('OVERDUE')]
            )
        )
        // Kiwi care is not had before, so it sorts with the rest by name.
        expect(result.map((r) => r.stage.id)).toEqual(['a1', 'k1'])
    })
    it('a rejected stage is not offered', () => {
        const p = program('progA', [stage('a1'), stage('a2')])
        const result = addableStages(
            [p],
            record([enrolment('enA', 'progA')], []),
            CLINIC,
            ({ programStageId }) => programStageId !== 'a1'
        )
        expect(result.map((r) => r.stage.id)).toEqual(['a2'])
    })
})
