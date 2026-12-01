import type { IsoDate } from './dates'
import {
    chronic,
    diagnosis,
    education,
    exam,
    type Form,
    goingHome,
    lab,
    malaria,
    medicines,
    procedure,
    reason,
    referral,
    vitals,
} from './forms'
import { ageAt, heightAt, type Patient, PENICILLIN, weightAt } from './patient'
import type { Random } from './random'

/** Weight always; height for children and now and then for adults, so the body mass index fills in. */
const body = (r: Random, p: Patient, date: IsoDate) => {
    const age = ageAt(p, date)
    const weight = weightAt(p, age) + r.normal(0, age < 5 ? 0.3 : 1)
    const height = age < 18 || r.chance(0.4) ? heightAt(p, age) : undefined
    return { weight, height }
}

const normalBp = (r: Random, p: Patient, date: IsoDate) => {
    const age = ageAt(p, date)
    if (age < 15) return {}
    return { sys: r.normal(112 + age / 3, 8), dia: r.normal(72 + age / 8, 6) }
}

/** A visit's forms: the ones it always has, and the ones it may have. */
export interface Plan {
    core: Form[]
    optional: Form[]
    /** Another visit this one leads to, some days later. */
    next?: { inDays: number; kind: 'sutureRemoval' }
}

const isAllergic = (p: Patient) => p.allergies === PENICILLIN

/** Co-trimoxazole for anyone allergic to penicillin; syrup for small children. */
const antibiotic = (p: Patient, age: number, days = 5) => {
    if (isAllergic(p)) return ['COTRIMOXAZOLE', 'BD', days] as const
    if (age < 8) return ['AMOXICILLIN_SYRUP', 'BD', days] as const
    return ['AMOXICILLIN', 'TDS', days] as const
}

export const ARCHETYPES = {
    malaria(r, p, date) {
        const age = ageAt(p, date)
        const temp = r.normal(38.8, 0.5)
        return {
            core: [
                malaria(
                    'POSITIVE',
                    r.chance(0.8) ? 'RDT' : 'MICROSCOPY',
                    r.chance(0.9) ? 'PF' : 'MIXED'
                ),
                diagnosis('MALARIA', 'CONFIRMED', 'HOME'),
                medicines(
                    ['ARTEMETHER_LUMEFANTRINE', 'BD', 3],
                    ['PARACETAMOL', 'TDS', 3]
                ),
            ],
            optional: [
                reason(
                    'FEVER',
                    r.int(1, 4),
                    r.pick([
                        'Hot at night, aches all over.',
                        'Fever and shivering since the weekend.',
                        'Headache and fever, not eating.',
                    ])
                ),
                vitals({
                    ...body(r, p, date),
                    temp: Math.max(37.6, temp),
                    pulse: r.normal(age < 5 ? 130 : 100, 8),
                }),
                ...(age < 12 && r.chance(0.5)
                    ? [lab({ hb: r.normal(10.2, 0.9) })]
                    : []),
                education('BED_NETS', 'DANGER_SIGNS'),
                goingHome(
                    date,
                    'UNCHANGED',
                    3,
                    'Finish all six doses. Drink plenty.'
                ),
            ],
        }
    },
    feverNoMalaria(r, p, date) {
        return {
            core: [malaria('NEGATIVE'), diagnosis('URTI', 'PRESUMED')],
            optional: [
                reason('FEVER', r.int(1, 3)),
                vitals({ ...body(r, p, date), temp: r.normal(38, 0.3) }),
                exam({
                    appearance: 'WELL',
                    ent: ['ABNORMAL', 'Red throat'],
                    chest: ['NORMAL'],
                }),
                medicines(['PARACETAMOL', 'TDS', 3]),
                goingHome(
                    date,
                    'UNCHANGED',
                    undefined,
                    'Come back if the fever lasts more than three days.'
                ),
            ],
        }
    },
    cold(r, p, date) {
        return {
            core: [diagnosis('URTI', 'PRESUMED')],
            optional: [
                reason(
                    'COUGH',
                    r.int(2, 6),
                    r.pick([
                        'Runny nose and cough.',
                        'Sore throat and blocked nose.',
                    ])
                ),
                vitals({ ...body(r, p, date), temp: r.normal(37.1, 0.3) }),
                exam({
                    appearance: 'WELL',
                    ent: ['ABNORMAL', r.pick(['Red throat', 'Runny nose'])],
                    chest: ['NORMAL'],
                }),
                medicines(['PARACETAMOL', 'PRN', 3]),
                goingHome(date, 'UNCHANGED'),
            ],
        }
    },
    pneumonia(r, p, date) {
        const age = ageAt(p, date)
        const spo2 = Math.round(r.normal(92, 2.5))
        const refer = spo2 < 92
        return {
            core: [
                vitals({
                    ...body(r, p, date),
                    temp: r.normal(38.6, 0.4),
                    rr: age < 5 ? r.int(46, 60) : r.int(28, 36),
                    spo2,
                    pulse: r.int(120, 150),
                }),
                exam({
                    appearance: refer ? 'VERY_UNWELL' : 'UNWELL',
                    chest: [
                        'ABNORMAL',
                        r.pick([
                            'Crackles at the right base',
                            'Fast breathing, chest indrawing',
                        ]),
                    ],
                }),
                diagnosis('PNEUMONIA', 'PRESUMED', refer ? 'REFERRED' : 'HOME'),
                medicines(antibiotic(p, age), ['PARACETAMOL', 'TDS', 3]),
                ...(refer
                    ? [
                          referral(
                              'DISTRICT_HOSPITAL',
                              'EMERGENCY',
                              'Low oxygen with pneumonia',
                              true
                          ),
                      ]
                    : []),
            ],
            optional: [
                reason('COUGH', r.int(2, 5), 'Cough and fast breathing.'),
                ...(refer ? [] : [goingHome(date, 'UNCHANGED', 2)]),
            ],
        }
    },
    diarrhoea(r, p, date) {
        const age = ageAt(p, date)
        const dehydrated = r.chance(0.3)
        return {
            core: [
                diagnosis(
                    dehydrated ? 'DIARRHOEA_DEHYDRATION' : 'DIARRHOEA',
                    'PRESUMED',
                    dehydrated && r.chance(0.5) ? 'OBSERVATION' : 'HOME'
                ),
                medicines(
                    ['ORS', 'PRN', 5],
                    ...(age < 15 ? [['ZINC', 'OD', 10] as const] : [])
                ),
            ],
            optional: [
                reason(
                    'DIARRHOEA',
                    r.int(1, 4),
                    'Loose stools several times a day.',
                    { drink: dehydrated && r.chance(0.3) }
                ),
                vitals({ ...body(r, p, date), temp: r.normal(37.3, 0.4) }),
                exam({
                    appearance: dehydrated ? 'UNWELL' : 'WELL',
                    dehydration: dehydrated,
                    abdomen: ['NORMAL'],
                }),
                education('HYGIENE'),
                goingHome(
                    date,
                    dehydrated ? 'IMPROVED' : 'UNCHANGED',
                    dehydrated ? 2 : undefined
                ),
            ],
        }
    },
    injury(r, p, date) {
        const site = r.pick([
            'Left forearm',
            'Right shin',
            'Scalp',
            'Right hand',
            'Left knee',
        ])
        const sutures = r.int(3, 8)
        const inDays = site === 'Scalp' ? 7 : 10
        return {
            core: [
                reason(
                    'INJURY',
                    0,
                    r.pick([
                        'Cut on a sheet of metal.',
                        'Fell off a bicycle.',
                        'Cut while clearing the field.',
                    ])
                ),
                procedure('SUTURING', site, {
                    sutures,
                    tetanus: true,
                    note: 'Cleaned, sutured, dressed.',
                }),
                diagnosis('WOUND', 'CONFIRMED'),
                goingHome(
                    date,
                    'IMPROVED',
                    inDays,
                    'Keep the wound clean and dry.'
                ),
            ],
            optional: [medicines(['PARACETAMOL', 'PRN', 3])],
            next: { inDays, kind: 'sutureRemoval' as const },
        }
    },
    sutureRemoval(r, _p, date) {
        return {
            core: [
                procedure('SUTURE_REMOVAL', 'Wound', {
                    note: r.pick(['Healed well.', 'Healed, small scab left.']),
                }),
            ],
            optional: [goingHome(date, 'IMPROVED')],
        }
    },
    graze(r, p, date) {
        return {
            core: [
                procedure(
                    'DRESSING',
                    r.pick(['Right knee', 'Left elbow', 'Both palms']),
                    { tetanus: r.chance(0.5) }
                ),
                diagnosis('WOUND', 'CONFIRMED'),
            ],
            optional: [
                reason('INJURY', r.int(0, 1)),
                goingHome(date, 'IMPROVED'),
            ],
        }
    },
    hypertension(r, p, date) {
        const bp = (p.bp ??= {
            sys: r.normal(162, 8),
            dia: r.normal(98, 4),
            trend: r.chance(0.6) ? -4 : 1,
        })
        bp.sys = Math.max(122, bp.sys + bp.trend + r.normal(0, 4))
        bp.dia = Math.max(76, bp.dia + bp.trend / 2 + r.normal(0, 2))
        const raised = bp.sys >= 140 || bp.dia >= 90
        const adherence =
            bp.trend < 0
                ? r.pick(['ALL', 'ALL', 'MOST'] as const)
                : r.pick(['MOST', 'POOR'] as const)
        return {
            core: [
                vitals({
                    weight: p.adultWeight + r.normal(0, 1),
                    sys: bp.sys,
                    dia: bp.dia,
                    pulse: r.normal(78, 6),
                }),
            ],
            optional: [
                chronic({
                    adherence,
                    smokes: p.smokes,
                    note: raised ? 'Still raised.' : 'Controlled.',
                }),
                diagnosis('HYPERTENSION', 'CONFIRMED'),
                medicines(
                    ['AMLODIPINE', 'OD', 30],
                    ...(raised && bp.sys > 155
                        ? [['HYDROCHLOROTHIAZIDE', 'OD', 30] as const]
                        : [])
                ),
                education(r.pick(['EXERCISE', 'MEDICINES', 'TOBACCO_ALCOHOL'])),
                goingHome(date, 'UNCHANGED', 28),
            ],
        }
    },
    diabetes(r, p, date) {
        const g = (p.glucose ??= {
            now: r.normal(12, 1.5),
            trend: r.chance(0.6) ? -0.8 : 0.2,
        })
        g.now = Math.max(6.2, g.now + g.trend + r.normal(0, 0.6))
        const fasting = r.chance(0.5)
        return {
            core: [
                lab({
                    glucose: g.now,
                    fasting,
                    urineGlucose: g.now > 11 ? 'PLUS_2' : 'NEGATIVE',
                }),
            ],
            optional: [
                vitals({
                    weight: p.adultWeight + r.normal(0, 1),
                    height: p.adultHeight,
                    ...normalBp(r, p, date),
                }),
                chronic({
                    adherence: g.trend < 0 ? 'ALL' : 'MOST',
                    feet: true,
                    vision: r.chance(0.1),
                }),
                diagnosis('DIABETES', 'CONFIRMED'),
                medicines(['METFORMIN', 'BD', 30]),
                education('NUTRITION', 'EXERCISE'),
                goingHome(date, 'UNCHANGED', 30),
            ],
        }
    },
    asthma(r, p, date) {
        return {
            core: [
                diagnosis('ASTHMA', 'CONFIRMED'),
                medicines(['SALBUTAMOL', 'PRN', 30]),
            ],
            optional: [
                reason('COUGH', r.int(1, 3), 'Wheezy at night.'),
                vitals({
                    ...body(r, p, date),
                    rr: r.int(22, 28),
                    spo2: r.int(93, 96),
                }),
                procedure('NEBULISATION', 'Chest', {
                    note: 'Salbutamol nebuliser, breathing easier after.',
                }),
                chronic({ adherence: 'MOST' }),
                goingHome(date, 'IMPROVED'),
            ],
        }
    },
    uti(r, p, date) {
        const age = ageAt(p, date)
        const childbearing = p.sex === 'FEMALE' && age >= 15 && age <= 45
        return {
            core: [
                lab({
                    nitrite: 'POSITIVE',
                    protein: 'TRACE',
                    ...(childbearing && { pregnancy: 'NEGATIVE' as const }),
                }),
                diagnosis('UTI', 'PRESUMED'),
                medicines(
                    r.chance(0.5)
                        ? ['CIPROFLOXACIN', 'BD', 3]
                        : ['COTRIMOXAZOLE', 'BD', 5]
                ),
            ],
            optional: [
                reason('URINARY', r.int(1, 5), 'Burning when passing urine.'),
                vitals({ ...body(r, p, date), temp: r.normal(37.2, 0.3) }),
                goingHome(date, 'UNCHANGED'),
            ],
        }
    },
    skin(r, p, date) {
        const abscess = r.chance(0.3)
        const age = ageAt(p, date)
        return {
            core: [
                exam({
                    appearance: 'WELL',
                    skin: [
                        'ABNORMAL',
                        abscess
                            ? 'Abscess on the thigh'
                            : 'Infected sores on the legs',
                    ],
                }),
                diagnosis('SKIN_INFECTION', 'PRESUMED'),
                ...(abscess
                    ? [
                          procedure('INCISION_DRAINAGE', 'Thigh', {
                              note: 'Drained and packed.',
                          }),
                      ]
                    : []),
                medicines(antibiotic(p, age)),
            ],
            optional: [
                reason('SKIN', r.int(3, 10)),
                goingHome(date, 'UNCHANGED', abscess ? 2 : undefined),
            ],
        }
    },
    scabies(r) {
        return {
            core: [
                diagnosis('SCABIES', 'PRESUMED'),
                medicines(
                    ['BENZYL_BENZOATE', 'OD', 3],
                    ['CHLORPHENAMINE', 'PRN', 5]
                ),
            ],
            optional: [
                reason('SKIN', r.int(7, 21), 'Itching, worse at night.'),
                exam({ skin: ['ABNORMAL', 'Burrows between the fingers'] }),
                education('HYGIENE', undefined, 'Wash all bedding.'),
            ],
        }
    },
    backPain(r, p, date) {
        const refer = r.chance(0.2)
        return {
            core: [
                diagnosis('BACK_PAIN', 'PRESUMED', refer ? 'REFERRED' : 'HOME'),
                medicines(['IBUPROFEN', 'TDS', 5]),
            ],
            optional: [
                reason(
                    'JOINT_PAIN',
                    r.int(3, 30),
                    'Low back pain after lifting.'
                ),
                vitals({ ...body(r, p, date), ...normalBp(r, p, date) }),
                ...(refer
                    ? [
                          referral(
                              'PHYSIOTHERAPY',
                              'ROUTINE',
                              'Back pain for more than a month'
                          ),
                      ]
                    : []),
            ],
        }
    },
    gastritis(r) {
        return {
            core: [
                diagnosis('GASTRITIS', 'PRESUMED'),
                medicines(['OMEPRAZOLE', 'OD', 14]),
            ],
            optional: [
                reason(
                    'ABDOMINAL_PAIN',
                    r.int(3, 14),
                    'Burning pain after meals.'
                ),
                exam({ abdomen: ['ABNORMAL', 'Tender in the upper abdomen'] }),
                education('TOBACCO_ALCOHOL'),
            ],
        }
    },
    anaemia(r, p, date) {
        return {
            core: [
                lab({ hb: r.normal(9, 0.8) }),
                diagnosis('ANAEMIA', 'CONFIRMED'),
                medicines(['FERROUS_FOLIC', 'OD', 30]),
            ],
            optional: [
                reason('OTHER', r.int(7, 30), 'Tired all the time.'),
                exam({ pallor: true, appearance: 'WELL' }),
                education('NUTRITION'),
                goingHome(date, 'UNCHANGED', 30),
            ],
        }
    },
    eyeEar(r, p, date) {
        const eye = r.chance(0.5)
        return {
            core: eye
                ? [
                      diagnosis('CONJUNCTIVITIS', 'PRESUMED'),
                      medicines(['TETRACYCLINE_EYE', 'BD', 5]),
                  ]
                : [
                      exam({ ent: ['ABNORMAL', 'Red, bulging eardrum'] }),
                      diagnosis('OTITIS', 'PRESUMED'),
                      medicines(antibiotic(p, ageAt(p, date)), [
                          'PARACETAMOL',
                          'PRN',
                          3,
                      ]),
                  ],
            optional: [
                reason(
                    'EYE_EAR',
                    r.int(1, 4),
                    eye ? 'Red, sticky eyes.' : 'Ear pain.'
                ),
            ],
        }
    },
    worms(r, p, date) {
        return {
            core: [
                diagnosis('WORMS', 'PRESUMED'),
                medicines(['ALBENDAZOLE', 'ONCE', 1]),
            ],
            optional: [
                reason('ABDOMINAL_PAIN', r.int(5, 20)),
                vitals(body(r, p, date)),
                education('HYGIENE'),
            ],
        }
    },
    dental(r) {
        return {
            core: [
                diagnosis('OTHER', 'PRESUMED', 'REFERRED', {
                    other: 'Dental abscess',
                }),
                referral('DENTAL', 'URGENT', 'Swollen jaw from a bad tooth'),
            ],
            optional: [
                reason('OTHER', r.int(2, 7), 'Toothache and a swollen face.'),
                medicines(
                    ['METRONIDAZOLE', 'TDS', 5],
                    ['PARACETAMOL', 'TDS', 3]
                ),
            ],
        }
    },
    checkup(r, p, date) {
        return {
            core: [
                vitals({
                    ...body(r, p, date),
                    temp: r.normal(36.7, 0.2),
                    ...normalBp(r, p, date),
                    pulse: r.normal(76, 6),
                }),
            ],
            optional: [
                reason('CHECKUP', 0),
                exam({
                    appearance: 'WELL',
                    chest: ['NORMAL'],
                    abdomen: ['NORMAL'],
                    ent: ['NORMAL'],
                    skin: ['NORMAL'],
                }),
                diagnosis('HEALTHY', 'CONFIRMED'),
                education(
                    r.pick([
                        'NUTRITION',
                        'EXERCISE',
                        'FAMILY_PLANNING',
                        'BED_NETS',
                    ])
                ),
            ],
        }
    },
} satisfies Record<string, (r: Random, p: Patient, date: IsoDate) => Plan>

export type Kind = keyof typeof ARCHETYPES
