import { describe, expect, it } from 'vitest'
import { nextVisit } from './nextVisit'
import type { ScheduleEvent, ScheduleFacts, ScheduleProgram } from './types'
import {
    BIRTH,
    CHECKUP,
    CHECKUP_FOLLOW_UP,
    CONTACT_2,
    CONTACT_3,
    CONTACT_4,
    CONTACT_5,
    CONTACT_6,
    DOB,
    FAMILY_PLANNING,
    FP_VISIT,
    IMM_14W,
    IMM_BIRTH,
    IMMUNISATION,
    KESTRAVA,
    METHOD,
    MR_1,
    MR_2,
    PNC_1,
    PNC_2,
    PNC_3,
    PREGNANCY,
} from './__tests__/kestrava'

const program = (id: string) => {
    const found = KESTRAVA.programs.find((p) => p.programId === id)
    if (!found) {
        throw new Error(id)
    }
    return found
}
const stored = (day: string) => `${day}T00:00:00.000`
let n = 0
const event = (
    stage: string,
    day: string,
    status = 'COMPLETED',
    values?: Record<string, string>
): ScheduleEvent => ({
    event: `ev${++n}`,
    programStage: stage,
    status,
    occurredAt: stored(day),
    dataValues: values
        ? Object.entries(values).map(([dataElement, value]) => ({
              dataElement,
              value,
          }))
        : undefined,
})
const skipped = (stage: string): ScheduleEvent => ({
    event: `ev${++n}`,
    programStage: stage,
    status: 'SKIPPED',
})
const form = (
    stage: string,
    day: string,
    values?: Record<string, string>
): ScheduleFacts['forms'][number] => ({
    eventId: `fm${++n}`,
    programStageId: stage,
    occurredAt: stored(day),
    values,
})
const facts = (visitDate: string, over: Partial<ScheduleFacts> = {}) => ({
    visitDate,
    calendar: 'gregorian' as const,
    enrollment: {
        enrolledAt: stored('2026-05-01'),
        occurredAt: stored('2026-04-01'),
    },
    attributes: [{ attribute: DOB, value: '2025-05-10' }],
    events: [],
    forms: [],
    ...over,
})
const suggested = (stage: string, date: string, reason: string) => {
    const step = KESTRAVA.programs
        .flatMap((p) => (p.kind === 'sequence' ? p.steps : [p.step]))
        .find((s) => s.programStageId === stage)
    return { kind: 'suggested', step, date, reason }
}
const pregnancy = program(PREGNANCY)
const immunisation = program(IMMUNISATION)
const planning = program(FAMILY_PLANNING)
const priorContacts = [CONTACT_2, CONTACT_3].map((s) => event(s, '2026-08-19'))

describe('nextVisit, sequence', () => {
    it('contact 5 at 34 weeks', () => {
        expect(
            nextVisit(
                pregnancy,
                facts('2026-10-28', {
                    events: priorContacts,
                    forms: [form(CONTACT_4, '2026-10-28')],
                })
            )
        ).toEqual(suggested(CONTACT_5, '2026-11-25', '34 weeks'))
    })

    it('contact 2 at 20 weeks from an 18-week booking', () => {
        expect(nextVisit(pregnancy, facts('2026-08-05'))).toEqual(
            suggested(CONTACT_2, '2026-08-19', '20 weeks')
        )
    })

    it('skip passes a step whose date is the visit date or before', () => {
        for (const visit of ['2026-08-19', '2026-08-26']) {
            expect(nextVisit(pregnancy, facts(visit))).toEqual(
                suggested(CONTACT_3, '2026-09-30', '26 weeks')
            )
        }
    })

    it('a skipped event counts as reached', () => {
        expect(
            nextVisit(
                pregnancy,
                facts('2026-09-01', {
                    events: [
                        event(CONTACT_2, '2026-08-19'),
                        skipped(CONTACT_3),
                    ],
                })
            )
        ).toEqual(suggested(CONTACT_4, '2026-10-28', '30 weeks'))
    })

    const toSix = [CONTACT_2, CONTACT_3, CONTACT_4, CONTACT_5, CONTACT_6].map(
        (s) => event(s, '2026-09-01')
    )

    it('a Birth passes the antenatal steps left', () => {
        expect(
            nextVisit(
                pregnancy,
                facts('2026-10-09', {
                    events: [...toSix, event(BIRTH, '2026-10-07')],
                })
            )
        ).toEqual(suggested(PNC_1, '2026-10-10', '3 days'))
    })

    it('a Birth on the page counts as the anchor', () => {
        expect(
            nextVisit(
                pregnancy,
                facts('2026-10-07', {
                    events: toSix,
                    forms: [form(BIRTH, '2026-10-07')],
                })
            )
        ).toEqual(suggested(PNC_1, '2026-10-10', '3 days'))
    })

    it('nothing next after postnatal week 6', () => {
        expect(
            nextVisit(
                pregnancy,
                facts('2026-11-18', {
                    events: [
                        event(BIRTH, '2026-10-07'),
                        event(PNC_1, '2026-10-10'),
                        event(PNC_2, '2026-10-14'),
                    ],
                    forms: [form(PNC_3, '2026-11-18')],
                })
            )
        ).toEqual({ kind: 'nothingNext' })
    })

    it('waits while the anchor is not recorded', () => {
        const all = [CONTACT_2, CONTACT_3, CONTACT_4, CONTACT_5, CONTACT_6].map(
            (s) => event(s, '2026-09-01')
        )
        const waiting = (r: ReturnType<typeof nextVisit>, stage: string) =>
            expect(r).toMatchObject({
                kind: 'waiting',
                step: { programStageId: stage },
            })
        waiting(
            nextVisit(
                pregnancy,
                facts('2026-10-01', {
                    events: [
                        ...all,
                        event('ancContact7', '2026-09-20'),
                        event('ancContact8', '2026-09-30'),
                    ],
                })
            ),
            PNC_1
        )
        waiting(
            nextVisit(pregnancy, facts('2026-10-01', { enrollment: {} })),
            CONTACT_2
        )
        waiting(
            nextVisit(immunisation, facts('2026-10-01', { attributes: [] })),
            IMM_BIRTH
        )
    })

    it('MR 2 at 18 months no sooner than 28 days after MR 1', () => {
        const doses = [
            'immBirth001',
            'imm6Weeks01',
            'imm10Weeks1',
            IMM_14W,
        ].map((s) => event(s, '2025-08-20'))
        expect(
            nextVisit(
                immunisation,
                facts('2026-10-20', {
                    events: doses,
                    forms: [form(MR_1, '2026-10-20')],
                })
            )
        ).toEqual(suggested(MR_2, '2026-11-17', 'at 18 months'))
    })

    it('catch-up books the day after the visit at the earliest', () => {
        expect(nextVisit(immunisation, facts('2026-11-18'))).toEqual(
            suggested(IMM_BIRTH, '2026-11-19', 'at birth')
        )
    })

    it('catch-up ignores a skipped dose for the minimum interval', () => {
        const doses = [
            'immBirth001',
            'imm6Weeks01',
            'imm10Weeks1',
            IMM_14W,
        ].map((s) => event(s, '2025-08-20'))
        expect(
            nextVisit(
                immunisation,
                facts('2026-11-05', { events: [...doses, skipped(MR_1)] })
            )
        ).toEqual(suggested(MR_2, '2026-11-10', 'at 18 months'))
    })

    it('no visit date gives waiting', () => {
        expect(nextVisit(pregnancy, facts(''))).toMatchObject({
            kind: 'waiting',
            step: { programStageId: CONTACT_2 },
        })
        expect(nextVisit(planning, facts(''))).toMatchObject({
            kind: 'waiting',
        })
    })
})

describe('nextVisit, repeat', () => {
    const fp = (value?: string) =>
        form(FP_VISIT, '2026-11-18', value ? { [METHOD]: value } : undefined)

    it('resupply 13 weeks after an injectable', () => {
        expect(
            nextVisit(
                planning,
                facts('2026-11-18', { forms: [fp('INJECTABLE')] })
            )
        ).toMatchObject({ date: '2027-02-17', reason: 'resupply in 13 weeks' })
        expect(
            nextVisit(planning, facts('2026-11-18', { forms: [fp('IMPLANT')] }))
        ).toMatchObject({ date: '2027-11-18', reason: 'in a year' })
    })

    it('byValue takes otherwise for a value that is only an object key', () => {
        expect(
            nextVisit(
                planning,
                facts('2026-11-18', { forms: [fp('constructor')] })
            )
        ).toMatchObject({ date: '2027-02-18', reason: 'in 3 months' })
    })

    it('byValue without a value takes otherwise', () => {
        expect(
            nextVisit(planning, facts('2026-11-18', { forms: [fp()] }))
        ).toMatchObject({ date: '2027-02-18', reason: 'in 3 months' })
        if (
            planning.kind !== 'repeat' ||
            !('byValue' in planning.step.timing)
        ) {
            throw new Error('fixture')
        }
        const { otherwise: _otherwise, ...timing } = planning.step.timing
        const without: ScheduleProgram = {
            ...planning,
            step: { ...planning.step, timing },
        }
        expect(
            nextVisit(without, facts('2026-11-18', { forms: [fp()] }))
        ).toMatchObject({ kind: 'waiting' })
    })

    it("byValue falls back to the saved value of the form's event", () => {
        const saved = {
            ...event(FP_VISIT, '2026-11-18', 'COMPLETED', {
                [METHOD]: 'INJECTABLE',
            }),
            event: 'evFp0000001',
        }
        expect(
            nextVisit(
                planning,
                facts('2026-11-18', {
                    events: [saved],
                    forms: [
                        {
                            eventId: 'evFp0000001',
                            programStageId: FP_VISIT,
                            occurredAt: stored('2026-11-18'),
                            values: undefined,
                        },
                    ],
                })
            )
        ).toMatchObject({ date: '2027-02-17' })
    })

    it('a repeat counted from an old event is floored to the day after the visit', () => {
        expect(
            nextVisit(
                planning,
                facts('2026-11-18', {
                    events: [
                        event(FP_VISIT, '2026-01-10', 'COMPLETED', {
                            [METHOD]: 'INJECTABLE',
                        }),
                    ],
                })
            )
        ).toMatchObject({ date: '2026-11-19' })
    })

    it('a repeat with no event yet is waiting', () => {
        expect(nextVisit(planning, facts('2026-11-18'))).toMatchObject({
            kind: 'waiting',
        })
    })
})

describe('nextVisit, on request', () => {
    it('is always onRequest', () => {
        expect(nextVisit(program(CHECKUP), facts('2026-11-18'))).toMatchObject({
            kind: 'onRequest',
            step: { programStageId: CHECKUP_FOLLOW_UP },
        })
    })
})
