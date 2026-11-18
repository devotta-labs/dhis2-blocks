import type {
    PersonRecord,
    VisitAttribute,
    VisitProgram,
    VisitStage,
} from '../api/types'
import {
    missingAttributes,
    newEnrollment,
    scheduledEventIds,
} from './enrollment'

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
const attribute = (
    id: string,
    over: Partial<VisitAttribute> = {}
): VisitAttribute => ({
    id,
    name: id,
    valueType: 'TEXT',
    unique: false,
    searchable: false,
    mandatory: false,
    generated: false,
    ...over,
})
const program = (
    stages: VisitStage[],
    attributes: VisitAttribute[] = []
): VisitProgram => ({
    id: 'prog0000001',
    name: 'Programme',
    trackedEntityType: 'type0000001',
    onlyEnrollOnce: false,
    displayIncidentDate: true,
    canEnroll: true,
    stages,
    attributes,
})
const input = (p: VisitProgram, attributes: Record<string, string> = {}) => ({
    program: p,
    recordedStageIds: ['sA'],
    trackedEntity: 'person00001',
    orgUnit: 'clinic00001',
    enrolledAt: '2026-11-16',
    occurredAt: '2026-11-10',
    attributes,
})

describe('newEnrollment', () => {
    it('builds an active enrolment at the clinic on the visit date', () => {
        const { enrollment, scheduled } = newEnrollment(
            input(program([stage('sA')]))
        )
        expect(enrollment).toMatchObject({
            trackedEntity: 'person00001',
            program: 'prog0000001',
            orgUnit: 'clinic00001',
            enrolledAt: '2026-11-16',
            occurredAt: '2026-11-10',
            status: 'ACTIVE',
            attributes: [],
        })
        expect(enrollment.enrollment).toMatch(/^[A-Za-z][A-Za-z0-9]{10}$/)
        expect(scheduled).toEqual([])
    })
    it('takes the id a form already carries', () => {
        const { enrollment } = newEnrollment({
            ...input(program([stage('sA')])),
            enrollmentId: 'enrolGiven1',
        })
        expect(enrollment.enrollment).toBe('enrolGiven1')
    })

    it('sends the given attributes', () => {
        const { enrollment } = newEnrollment(
            input(program([stage('sA')]), { attrA000001: 'x' })
        )
        expect(enrollment.attributes).toEqual([
            { attribute: 'attrA000001', value: 'x' },
        ])
    })
    it('schedules auto-generated stages other than the one being recorded', () => {
        const p = program([
            stage('sA', { autoGenerateEvent: true }),
            stage('sB', {
                autoGenerateEvent: true,
                minDaysFromStart: 7,
                generatedByEnrollmentDate: true,
            }),
            stage('sC', { autoGenerateEvent: true, minDaysFromStart: 7 }),
            stage('sD'),
        ])
        const { enrollment, scheduled } = newEnrollment(input(p))
        expect(
            scheduled.map((e) => [e.programStage, e.status, e.scheduledAt])
        ).toEqual([
            ['sB', 'SCHEDULE', '2026-11-23'],
            ['sC', 'SCHEDULE', '2026-11-17'],
        ])
        expect(scheduled[0]).toMatchObject({
            enrollment: enrollment.enrollment,
            trackedEntity: 'person00001',
            orgUnit: 'clinic00001',
            program: 'prog0000001',
            dataValues: [],
        })
    })
})

describe('scheduledEventIds', () => {
    it('makes an id for each stage generated on enrolment, which its scheduled event takes', () => {
        const p = program([
            stage('sA'),
            stage('sB', { autoGenerateEvent: true }),
            stage('sC', { autoGenerateEvent: true, canWrite: false }),
        ])
        const eventIds = scheduledEventIds(p)
        expect(Object.keys(eventIds)).toEqual(['sB'])
        expect(
            newEnrollment({ ...input(p), eventIds }).scheduled.map(
                ({ event }) => event
            )
        ).toEqual([eventIds.sB])
    })
})

describe('newEnrollment write access', () => {
    it('schedules only stages the user can write', () => {
        const p = program([
            stage('sA'),
            stage('sB', { autoGenerateEvent: true, canWrite: false }),
            stage('sC', { autoGenerateEvent: true }),
        ])
        expect(
            newEnrollment(input(p)).scheduled.map((e) => e.programStage)
        ).toEqual(['sC'])
    })
})

describe('missingAttributes', () => {
    it('lists mandatory ones she has no value for', () => {
        const need = attribute('attrA000001', { mandatory: true })
        const have = attribute('attrB000001', { mandatory: true })
        const p = program(
            [],
            [
                need,
                have,
                attribute('attrC000001'),
                attribute('attrD000001', { mandatory: true, generated: true }),
            ]
        )
        const record: PersonRecord = {
            trackedEntity: 'person00001',
            trackedEntityType: 'type0000001',
            attributes: [{ attribute: 'attrB000001', value: 'v' }],
            enrollments: [],
            events: [],
            unavailable: [],
            truncated: [],
        }
        expect(missingAttributes(p, record)).toEqual([need])
    })
})
