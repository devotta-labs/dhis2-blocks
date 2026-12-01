import { STAGE } from '../catalogue'
import { addDays, type IsoDate } from './dates'

export type Value = string | number | boolean | undefined
export type Values = Record<string, Value>

/** One filled form: an event of one stage. */
export interface Form {
    stage: string
    values: Values
    /** Left open rather than completed. */
    active?: boolean
}

/** One visit: the forms filled for a person on one day at one clinic. */
export interface Visit {
    date: IsoDate
    forms: Form[]
}

const form = (stage: string, values: Values) =>
    ({ stage, values }) satisfies Form
const one = (n: number) => Math.round(n * 10) / 10

/** The rule's own sum, so the stored value is the one the form would assign. */
export const bmi = (weight: number, height: number) =>
    Math.round((weight * 100000) / (height * height)) / 10

export const reason = (
    complaint: string,
    days: number,
    history?: string,
    danger: { drink?: boolean; convulsions?: boolean; drowsy?: boolean } = {}
) =>
    form(STAGE.REASON, {
        WLK_COMPLAINT: complaint,
        WLK_COMPLAINT_DAYS: days,
        WLK_HISTORY: history,
        WLK_DANGER_DRINK: danger.drink,
        WLK_DANGER_CONVULSIONS: danger.convulsions,
        WLK_DANGER_DROWSY: danger.drowsy,
    })

export const vitals = (v: {
    weight?: number
    height?: number
    temp?: number
    sys?: number
    dia?: number
    pulse?: number
    rr?: number
    spo2?: number
}) =>
    form(STAGE.VITALS, {
        WLK_WEIGHT: v.weight === undefined ? undefined : one(v.weight),
        WLK_HEIGHT: v.height === undefined ? undefined : Math.round(v.height),
        WLK_BMI:
            v.weight !== undefined && v.height !== undefined
                ? bmi(one(v.weight), Math.round(v.height))
                : undefined,
        WLK_TEMP: v.temp === undefined ? undefined : one(v.temp),
        WLK_BP_SYS: v.sys === undefined ? undefined : Math.round(v.sys),
        WLK_BP_DIA: v.dia === undefined ? undefined : Math.round(v.dia),
        WLK_PULSE: v.pulse === undefined ? undefined : Math.round(v.pulse),
        WLK_RESP_RATE: v.rr === undefined ? undefined : Math.round(v.rr),
        WLK_SPO2: v.spo2 === undefined ? undefined : Math.round(v.spo2),
    })

type Finding = readonly ['NORMAL' | 'ABNORMAL' | 'NOT_EXAMINED', string?]

export const exam = (e: {
    appearance?: 'WELL' | 'UNWELL' | 'VERY_UNWELL'
    pallor?: boolean
    dehydration?: boolean
    chest?: Finding
    abdomen?: Finding
    ent?: Finding
    skin?: Finding
    other?: string
}) => {
    const values: Values = {
        WLK_APPEARANCE: e.appearance,
        WLK_PALLOR: e.pallor,
        WLK_DEHYDRATION: e.dehydration,
        WLK_EX_OTHER: e.other,
    }
    for (const [key, code] of [
        ['chest', 'WLK_EX_CHEST'],
        ['abdomen', 'WLK_EX_ABDOMEN'],
        ['ent', 'WLK_EX_ENT'],
        ['skin', 'WLK_EX_SKIN'],
    ] as const) {
        const finding = e[key]
        if (!finding) continue
        values[code] = finding[0]
        values[`${code}_NOTE`] = finding[1]
    }
    return form(STAGE.EXAM, values)
}

export const malaria = (
    result: 'POSITIVE' | 'NEGATIVE',
    test: 'RDT' | 'MICROSCOPY' = 'RDT',
    species?: string
) =>
    form(STAGE.MALARIA, {
        WLK_MALARIA_TEST: test,
        WLK_MALARIA_RESULT: result,
        // The species is asked only of a positive test.
        WLK_MALARIA_SPECIES:
            result === 'POSITIVE' ? (species ?? 'PF') : undefined,
    })

export const lab = (l: {
    hb?: number
    glucose?: number
    fasting?: boolean
    protein?: string
    urineGlucose?: string
    nitrite?: 'POSITIVE' | 'NEGATIVE'
    pregnancy?: 'POSITIVE' | 'NEGATIVE'
}) =>
    form(STAGE.LAB, {
        WLK_HB: l.hb === undefined ? undefined : one(l.hb),
        WLK_GLUCOSE: l.glucose === undefined ? undefined : one(l.glucose),
        WLK_GLUCOSE_FASTING: l.glucose === undefined ? undefined : l.fasting,
        WLK_URINE_PROTEIN: l.protein,
        WLK_URINE_GLUCOSE: l.urineGlucose,
        WLK_URINE_NITRITE: l.nitrite,
        WLK_PREGNANCY_TEST: l.pregnancy,
    })

export const diagnosis = (
    code: string,
    certainty: 'CONFIRMED' | 'PRESUMED',
    outcome: 'HOME' | 'OBSERVATION' | 'REFERRED' = 'HOME',
    extra: { plan?: string; second?: string; other?: string } = {}
) =>
    form(STAGE.DIAGNOSIS, {
        WLK_DIAGNOSIS: code,
        // Another diagnosis is named only for Other.
        WLK_DIAGNOSIS_OTHER: code === 'OTHER' ? extra.other : undefined,
        WLK_CERTAINTY: certainty,
        WLK_DIAGNOSIS_2: extra.second,
        WLK_PLAN: extra.plan,
        WLK_OUTCOME: outcome,
    })

export type Dose = readonly [medicine: string, frequency: string, days: number]

export const medicines = (...doses: Dose[]) => {
    const values: Values = { WLK_MED_EXPLAINED: true }
    doses.slice(0, 3).forEach(([medicine, frequency, days], i) => {
        values[`WLK_MED_${i + 1}`] = medicine
        values[`WLK_MED_${i + 1}_FREQ`] = frequency
        values[`WLK_MED_${i + 1}_DAYS`] = days
    })
    return form(STAGE.MEDICINES, values)
}

export const procedure = (
    code: string,
    site: string,
    extra: { sutures?: number; tetanus?: boolean; note?: string } = {}
) =>
    form(STAGE.PROCEDURE, {
        WLK_PROCEDURE: code,
        WLK_PROCEDURE_SITE: site,
        // Sutures are counted only when suturing.
        WLK_SUTURES: code === 'SUTURING' ? extra.sutures : undefined,
        WLK_TETANUS: extra.tetanus,
        WLK_PROCEDURE_NOTE: extra.note,
    })

export const chronic = (c: {
    adherence?: 'ALL' | 'MOST' | 'POOR' | 'STOPPED'
    sideEffects?: string
    smokes?: boolean
    feet?: boolean
    vision?: boolean
    note?: string
}) =>
    form(STAGE.CHRONIC, {
        WLK_ADHERENCE: c.adherence,
        WLK_SIDE_EFFECTS: c.sideEffects,
        WLK_SMOKES: c.smokes,
        WLK_FEET_CHECKED: c.feet,
        WLK_VISION_CHANGE: c.vision,
        WLK_CHRONIC_NOTE: c.note,
    })

export const education = (topic: string, topic2?: string, note?: string) =>
    form(STAGE.EDUCATION, {
        WLK_TOPIC: topic,
        WLK_TOPIC_2: topic2,
        WLK_EDUCATION_NOTE: note,
    })

export const referral = (
    to: string,
    urgency: 'EMERGENCY' | 'URGENT' | 'ROUTINE',
    why: string,
    transport?: boolean
) =>
    form(STAGE.REFERRAL, {
        WLK_REFERRED_TO: to,
        WLK_URGENCY: urgency,
        WLK_REFERRAL_REASON: why,
        WLK_TRANSPORT: transport,
    })

/** `followUpInDays` sets a follow-up and its date after the visit; without it there is neither. */
export const goingHome = (
    visitDate: IsoDate,
    condition: 'IMPROVED' | 'UNCHANGED' | 'WORSE',
    followUpInDays?: number,
    advice?: string
) =>
    form(STAGE.GOING_HOME, {
        WLK_CONDITION_LEAVING: condition,
        WLK_ADVICE: advice,
        WLK_RETURN_SIGNS: true,
        WLK_FOLLOW_UP: followUpInDays !== undefined,
        WLK_FOLLOW_UP_DATE:
            followUpInDays === undefined
                ? undefined
                : addDays(visitDate, Math.max(1, followUpInDays)),
    })
