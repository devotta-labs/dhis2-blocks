import type { ScheduleProgram, SequenceStep, VisitSchedule } from '../types'

export const PREGNANCY = 'pregnancy1'
export const CONTACT_2 = 'ancContact2'
export const CONTACT_3 = 'ancContact3'
export const CONTACT_4 = 'ancContact4'
export const CONTACT_5 = 'ancContact5'
export const CONTACT_6 = 'ancContact6'
export const CONTACT_7 = 'ancContact7'
export const CONTACT_8 = 'ancContact8'
export const BIRTH = 'birthStage1'
export const PNC_1 = 'postnatal01'
export const PNC_2 = 'postnatal02'
export const PNC_3 = 'postnatal03'
export const IMMUNISATION = 'immunisatn1'
export const IMM_BIRTH = 'immBirth001'
export const IMM_6W = 'imm6Weeks01'
export const IMM_10W = 'imm10Weeks1'
export const IMM_14W = 'imm14Weeks1'
export const MR_1 = 'measlesRub1'
export const MR_2 = 'measlesRub2'
export const DOB = 'dateOfBirth'
export const FAMILY_PLANNING = 'famPlan0001'
export const FP_VISIT = 'fpVisit0001'
export const METHOD = 'fpMethod001'
export const CHECKUP = 'checkup0001'
export const CHECKUP_FOLLOW_UP = 'checkupFoll1'

const contacts: [string, number, string][] = [
    [CONTACT_2, 140, '20 weeks'],
    [CONTACT_3, 182, '26 weeks'],
    [CONTACT_4, 210, '30 weeks'],
    [CONTACT_5, 238, '34 weeks'],
    [CONTACT_6, 252, '36 weeks'],
    [CONTACT_7, 266, '38 weeks'],
    [CONTACT_8, 280, '40 weeks'],
]
const postnatal: [string, number, string][] = [
    [PNC_1, 3, '3 days'],
    [PNC_2, 7, '7 days'],
    [PNC_3, 42, '6 weeks'],
]
const vaccines: [string, string, number, number, string][] = [
    [IMM_BIRTH, 'Birth vaccines', 0, 0, 'at birth'],
    [IMM_6W, '6-week vaccines', 42, 0, 'at 6 weeks'],
    [IMM_10W, '10-week vaccines', 70, 0, 'at 10 weeks'],
    [IMM_14W, '14-week vaccines', 98, 0, 'at 14 weeks'],
    [MR_1, '9-month vaccines (MR 1)', 0, 9, 'at 9 months'],
    [MR_2, '18-month vaccines (MR 2)', 0, 18, 'at 18 months'],
]

const pregnancy: ScheduleProgram = {
    programId: PREGNANCY,
    kind: 'sequence',
    passed: 'skip',
    offerClose: true,
    steps: [
        ...contacts.map(([programStageId, days, reason], i): SequenceStep => ({
            programStageId,
            label: `ANC contact ${i + 2}`,
            anchor: { from: 'incidentDate' },
            after: { days },
            reason,
            lateAfterDays: 14,
        })),
        ...postnatal.map(([programStageId, days, reason], i): SequenceStep => ({
            programStageId,
            label: `Postnatal check ${i + 1}`,
            anchor: { from: 'event', programStageId: BIRTH },
            after: { days },
            reason,
            lateAfterDays: 3,
        })),
    ],
}

const immunisation: ScheduleProgram = {
    programId: IMMUNISATION,
    kind: 'sequence',
    passed: 'catchUp',
    steps: vaccines.map(
        ([programStageId, label, days, months, reason], i): SequenceStep => ({
            programStageId,
            label,
            anchor: { from: 'attribute', attributeId: DOB },
            after: months ? { months } : { days },
            reason,
            ...(i > 0 && { minAfterPrevious: { days: 28 } }),
            lateAfterDays: 28,
        })
    ),
}

export const KESTRAVA: VisitSchedule = {
    programs: [
        pregnancy,
        immunisation,
        {
            programId: FAMILY_PLANNING,
            kind: 'repeat',
            step: {
                programStageId: FP_VISIT,
                label: 'Family planning visit',
                lateAfterDays: 14,
                timing: {
                    dataElementId: METHOD,
                    byValue: {
                        INJECTABLE: {
                            after: { days: 91 },
                            reason: 'resupply in 13 weeks',
                        },
                        IMPLANT: { after: { years: 1 }, reason: 'in a year' },
                        IUD: { after: { years: 1 }, reason: 'in a year' },
                        LAM: { after: { months: 1 }, reason: 'in a month' },
                    },
                    otherwise: { after: { months: 3 }, reason: 'in 3 months' },
                },
            },
        },
        {
            programId: CHECKUP,
            kind: 'onRequest',
            step: {
                programStageId: CHECKUP_FOLLOW_UP,
                label: 'Check-up follow-up',
                reason: 'Asked for',
                lateAfterDays: 7,
            },
        },
    ],
}
