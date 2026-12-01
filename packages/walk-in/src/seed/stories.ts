import { addDays, type IsoDate } from './dates'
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
import { attrsOf } from './people'
import { DIABETES, HYPERTENSION, type Patient, PENICILLIN } from './patient'

const CLINIC = 'HARROW'

/** A visit `offset` days before the run date; forms after `openFrom` are left open. */
type Day = [offset: number, forms: (date: IsoDate) => Form[], openFrom?: number]

const visits = (runDate: IsoDate, days: Day[]) =>
    days.map(([offset, forms, openFrom]) => {
        const date = addDays(runDate, -offset)
        return {
            date,
            forms: forms(date).map((f, i) => ({
                ...f,
                active: openFrom !== undefined && i >= openFrom,
            })),
        }
    })

const story = (
    key: string,
    story: string,
    first: string,
    last: string,
    p: Patient,
    village: string,
    phoneNumber: string,
    runDate: IsoDate,
    days: Day[]
) => ({
    key,
    clinic: CLINIC,
    story,
    attrs: attrsOf(first, last, p, village, phoneNumber),
    visits: visits(runDate, days),
})

const AML = ['AMLODIPINE', 'OD', 30] as const
const HCTZ = ['HYDROCHLOROTHIAZIDE', 'OD', 30] as const
const MET = ['METFORMIN', 'BD', 30] as const

/** Four Harrow Bridge people with histories worth opening in a demo. */
export const stories = (runDate: IsoDate) => {
    const born = (years: number, days: number) =>
        addDays(runDate, -Math.round(years * 365.25) - days)
    const teodric: Patient = {
        sex: 'MALE',
        dob: born(56, 131),
        adultWeight: 84,
        adultHeight: 174,
        conditions: [HYPERTENSION],
    }
    const mireva: Patient = {
        sex: 'FEMALE',
        dob: born(4, 97),
        adultWeight: 0,
        adultHeight: 0,
        conditions: [],
    }
    const esmira: Patient = {
        sex: 'FEMALE',
        dob: born(48, 22),
        adultWeight: 82,
        adultHeight: 162,
        allergies: PENICILLIN,
        conditions: [DIABETES],
    }
    const jarek: Patient = {
        sex: 'MALE',
        dob: born(23, 250),
        adultWeight: 70,
        adultHeight: 178,
        conditions: [],
    }

    return [
        story(
            'STORY-1',
            'Hypertension over eight visits, improving',
            'Teodric',
            'Halloran',
            teodric,
            'Brackenby',
            '0741 552 019',
            runDate,
            [
                [
                    480,
                    (d) => [
                        vitals({
                            weight: 84.2,
                            height: 174,
                            sys: 172,
                            dia: 104,
                            pulse: 84,
                        }),
                        reason(
                            'HEADACHE',
                            14,
                            'Headaches in the mornings for two weeks.'
                        ),
                        exam({
                            appearance: 'WELL',
                            other: 'No weakness, speech normal.',
                        }),
                        diagnosis('HYPERTENSION', 'PRESUMED', 'HOME', {
                            plan: 'Measure again in four weeks before starting treatment.',
                        }),
                        education(
                            'EXERCISE',
                            'TOBACCO_ALCOHOL',
                            'Smokes ten a day; less salt.'
                        ),
                        goingHome(d, 'UNCHANGED', 28),
                    ],
                ],
                [
                    450,
                    (d) => [
                        vitals({ weight: 84, sys: 168, dia: 102, pulse: 80 }),
                        diagnosis('HYPERTENSION', 'CONFIRMED', 'HOME', {
                            plan: 'Start amlodipine.',
                        }),
                        medicines(AML),
                        chronic({ adherence: 'ALL', smokes: true }),
                        goingHome(d, 'UNCHANGED', 30),
                    ],
                ],
                [
                    390,
                    (d) => [
                        vitals({ weight: 83.5, sys: 162, dia: 99, pulse: 78 }),
                        chronic({
                            adherence: 'MOST',
                            sideEffects: 'Ankles swell in the evening',
                            smokes: true,
                        }),
                        medicines(AML, HCTZ),
                        goingHome(d, 'UNCHANGED', 30),
                    ],
                ],
                [
                    300,
                    (d) => [
                        vitals({ weight: 83.9, sys: 158, dia: 97 }),
                        chronic({
                            adherence: 'POOR',
                            smokes: true,
                            note: 'Ran out of tablets for two weeks.',
                        }),
                        medicines(AML, HCTZ),
                        education('MEDICINES'),
                        goingHome(d, 'UNCHANGED', 30),
                    ],
                ],
                [
                    230,
                    () => [
                        vitals({ weight: 83, temp: 37.4, sys: 150, dia: 94 }),
                        reason('COUGH', 4, 'Cough and a runny nose.'),
                        diagnosis('URTI', 'PRESUMED', 'HOME', {
                            second: 'HYPERTENSION',
                        }),
                        medicines(['PARACETAMOL', 'PRN', 3]),
                    ],
                ],
                [
                    150,
                    (d) => [
                        vitals({ weight: 82.1, sys: 144, dia: 90, pulse: 74 }),
                        chronic({
                            adherence: 'ALL',
                            smokes: false,
                            note: 'Stopped smoking in the spring.',
                        }),
                        medicines(AML, HCTZ),
                        goingHome(d, 'IMPROVED', 60),
                    ],
                ],
                [
                    75,
                    (d) => [
                        vitals({
                            weight: 81.6,
                            height: 174,
                            sys: 138,
                            dia: 86,
                        }),
                        lab({
                            glucose: 5.6,
                            fasting: true,
                            protein: 'NEGATIVE',
                        }),
                        chronic({ adherence: 'ALL', smokes: false }),
                        medicines(AML, HCTZ),
                        goingHome(d, 'IMPROVED', 75),
                    ],
                ],
                [
                    0,
                    () => [
                        vitals({ weight: 81, sys: 134, dia: 84, pulse: 72 }),
                        chronic({
                            adherence: 'ALL',
                            smokes: false,
                            note: 'Controlled.',
                        }),
                        medicines(AML, HCTZ),
                    ],
                    2,
                ],
            ]
        ),
        story(
            'STORY-2',
            'A child with repeated malaria and a pneumonia referral',
            'Mireva',
            'Ashcombe',
            mireva,
            'Ashgrove',
            '0768 304 772',
            runDate,
            [
                [
                    430,
                    (d) => [
                        vitals({
                            weight: 13.1,
                            height: 94,
                            temp: 38.9,
                            pulse: 132,
                        }),
                        reason('FEVER', 2, 'Hot and crying at night.'),
                        malaria('POSITIVE', 'RDT', 'PF'),
                        diagnosis('MALARIA', 'CONFIRMED'),
                        medicines(
                            ['ARTEMETHER_LUMEFANTRINE', 'BD', 3],
                            ['PARACETAMOL', 'TDS', 3]
                        ),
                        goingHome(d, 'UNCHANGED', 3),
                    ],
                ],
                [
                    300,
                    () => [
                        vitals({ weight: 13.6, temp: 39.2, pulse: 138 }),
                        malaria('POSITIVE', 'RDT', 'PF'),
                        lab({ hb: 9.6 }),
                        diagnosis('MALARIA', 'CONFIRMED', 'HOME', {
                            second: 'ANAEMIA',
                        }),
                        medicines(
                            ['ARTEMETHER_LUMEFANTRINE', 'BD', 3],
                            ['FERROUS_FOLIC', 'OD', 30]
                        ),
                        education(
                            'BED_NETS',
                            undefined,
                            'The family has one net for five people.'
                        ),
                    ],
                ],
                [
                    170,
                    (d) => [
                        reason('FEVER', 1),
                        malaria('POSITIVE', 'MICROSCOPY', 'PF'),
                        diagnosis('MALARIA', 'CONFIRMED'),
                        medicines(['ARTEMETHER_LUMEFANTRINE', 'BD', 3]),
                        education(
                            'BED_NETS',
                            'DANGER_SIGNS',
                            'Given a second net.'
                        ),
                        goingHome(d, 'UNCHANGED', 3),
                    ],
                ],
                [
                    60,
                    () => [
                        vitals({
                            weight: 14.8,
                            temp: 38.9,
                            rr: 54,
                            spo2: 89,
                            pulse: 150,
                        }),
                        reason('COUGH', 3, 'Fast breathing, will not drink.', {
                            drink: true,
                        }),
                        exam({
                            appearance: 'VERY_UNWELL',
                            chest: [
                                'ABNORMAL',
                                'Chest indrawing, crackles on the right',
                            ],
                        }),
                        diagnosis('PNEUMONIA', 'PRESUMED', 'REFERRED'),
                        medicines(['AMOXICILLIN_SYRUP', 'ONCE', 1]),
                        referral(
                            'DISTRICT_HOSPITAL',
                            'EMERGENCY',
                            'Severe pneumonia with low oxygen. First dose of amoxicillin given.',
                            true
                        ),
                    ],
                ],
                [
                    45,
                    (d) => [
                        vitals({
                            weight: 14.5,
                            height: 101,
                            temp: 36.8,
                            rr: 28,
                            spo2: 98,
                        }),
                        exam({ appearance: 'WELL', chest: ['NORMAL'] }),
                        goingHome(
                            d,
                            'IMPROVED',
                            undefined,
                            'Home from the district hospital after five days.'
                        ),
                    ],
                ],
                [
                    1,
                    () => [
                        vitals({ weight: 15.2, temp: 38.2, rr: 30, spo2: 97 }),
                        reason('FEVER', 1, 'Warm since this morning.'),
                        malaria('NEGATIVE'),
                        diagnosis('URTI', 'PRESUMED'),
                        medicines(['PARACETAMOL', 'TDS', 3]),
                    ],
                ],
            ]
        ),
        story(
            'STORY-3',
            'A woman with type 2 diabetes, penicillin allergy',
            'Esmira',
            'Kettering',
            esmira,
            'Brackenby',
            '0729 810 446',
            runDate,
            [
                [
                    400,
                    () => [
                        vitals({ weight: 82, height: 162, sys: 132, dia: 84 }),
                        reason(
                            'CHECKUP',
                            0,
                            'Always thirsty, up at night to pass urine.'
                        ),
                        lab({
                            glucose: 13.2,
                            fasting: false,
                            urineGlucose: 'PLUS_2',
                        }),
                        diagnosis('DIABETES', 'CONFIRMED', 'HOME', {
                            plan: 'Start metformin. Fasting glucose in a month.',
                        }),
                        medicines(MET),
                        education('NUTRITION', 'EXERCISE'),
                    ],
                ],
                [
                    370,
                    (d) => [
                        lab({ glucose: 9.8, fasting: true }),
                        chronic({
                            adherence: 'MOST',
                            sideEffects: 'Loose stools the first week',
                        }),
                        medicines(MET),
                        goingHome(d, 'UNCHANGED', 60),
                    ],
                ],
                [
                    300,
                    () => [
                        reason('URINARY', 3, 'Burning when passing urine.'),
                        lab({
                            nitrite: 'POSITIVE',
                            protein: 'TRACE',
                            urineGlucose: 'TRACE',
                            pregnancy: 'NEGATIVE',
                        }),
                        diagnosis('UTI', 'PRESUMED', 'HOME', {
                            second: 'DIABETES',
                            plan: 'Allergic to penicillin: ciprofloxacin.',
                        }),
                        medicines(['CIPROFLOXACIN', 'BD', 3], MET),
                    ],
                ],
                [
                    250,
                    () => [
                        vitals({
                            weight: 79.4,
                            height: 162,
                            sys: 128,
                            dia: 80,
                        }),
                        lab({ glucose: 8.4, fasting: true }),
                        chronic({
                            adherence: 'ALL',
                            feet: true,
                            vision: false,
                        }),
                    ],
                ],
                [
                    160,
                    (d) => [
                        lab({ glucose: 7.6, fasting: true }),
                        chronic({ adherence: 'ALL', feet: true }),
                        medicines(MET),
                        goingHome(d, 'IMPROVED', 80),
                    ],
                ],
                [
                    75,
                    () => [
                        vitals({
                            weight: 77.1,
                            height: 162,
                            sys: 126,
                            dia: 78,
                        }),
                        lab({
                            glucose: 7.1,
                            fasting: true,
                            urineGlucose: 'NEGATIVE',
                        }),
                        chronic({
                            adherence: 'ALL',
                            feet: true,
                            vision: false,
                            note: 'Walks to the market every day.',
                        }),
                        education('EXERCISE'),
                    ],
                ],
                [
                    14,
                    (d) => [
                        lab({ glucose: 7.4, fasting: true }),
                        chronic({ adherence: 'ALL', feet: true }),
                        medicines(MET),
                        goingHome(d, 'IMPROVED', 60),
                    ],
                ],
            ]
        ),
        story(
            'STORY-4',
            'A young man with a hand laceration, sutures and removal',
            'Jarek',
            'Dallow',
            jarek,
            'Cobble End',
            '0782 117 935',
            runDate,
            [
                [
                    290,
                    (d) => [
                        vitals({ weight: 70.5, temp: 39.1, pulse: 104 }),
                        reason('FEVER', 3, 'Fever and aching all over.'),
                        malaria('POSITIVE', 'RDT', 'PF'),
                        diagnosis('MALARIA', 'CONFIRMED'),
                        medicines(
                            ['ARTEMETHER_LUMEFANTRINE', 'BD', 3],
                            ['PARACETAMOL', 'TDS', 3]
                        ),
                        goingHome(d, 'UNCHANGED'),
                    ],
                ],
                [
                    12,
                    (d) => [
                        vitals({ weight: 70, sys: 124, dia: 78, pulse: 96 }),
                        reason(
                            'INJURY',
                            0,
                            'Cut the left palm with a machete clearing the field.'
                        ),
                        procedure('SUTURING', 'Left palm', {
                            sutures: 6,
                            tetanus: true,
                            note: 'Cleaned, six sutures, dressed. Tendons intact.',
                        }),
                        diagnosis('WOUND', 'CONFIRMED'),
                        medicines(
                            ['AMOXICILLIN', 'TDS', 5],
                            ['PARACETAMOL', 'PRN', 3]
                        ),
                        goingHome(
                            d,
                            'IMPROVED',
                            10,
                            'Keep the hand dry and raised.'
                        ),
                    ],
                ],
                [
                    2,
                    (d) => [
                        procedure('SUTURE_REMOVAL', 'Left palm', {
                            note: 'Healed well, full grip.',
                        }),
                        goingHome(d, 'IMPROVED'),
                    ],
                ],
            ]
        ),
    ]
}

export const STORY_NAMES = [
    'Teodric Halloran',
    'Mireva Ashcombe',
    'Esmira Kettering',
    'Jarek Dallow',
]
