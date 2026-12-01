import type { FieldSpec, FormSpec } from './labData'

/** What a field may add to its name and type: whether it is required, and the reopened visit's stored value. */
type Extra = Pick<FieldSpec, 'compulsory' | 'saved'>

const as = (valueType: string) => (name: string, extra?: Extra) =>
    ({ name, valueType, ...extra }) satisfies FieldSpec

export const text = as('TEXT')
export const longText = as('LONG_TEXT')
export const number = as('NUMBER')
/** A count that may be zero. */
export const count = as('INTEGER_ZERO_OR_POSITIVE')
/** A whole number above zero. */
export const positive = as('INTEGER_POSITIVE')
export const yesNo = as('BOOLEAN')
/** A tick box: ticked, or no value. */
export const tick = as('TRUE_ONLY')
export const date = as('DATE')
/** One option of a set, stored as its code. */
export const choice = (
    name: string,
    options: readonly string[],
    extra?: Extra
) => ({ name, valueType: 'TEXT', options, ...extra }) satisfies FieldSpec

export const BLOOD_GROUP = ['A', 'B', 'AB', 'O']
export const RHESUS = ['Positive', 'Negative']
export const HIV_RESULT = ['Negative', 'Positive', 'Inconclusive', 'Not done']
export const RAPID_RESULT = ['Non-reactive', 'Reactive', 'Not done']
export const DIPSTICK = ['Nil', 'Trace', '+', '++', '+++']
export const OEDEMA = ['None', '+', '++', '+++']
export const ANC_COUNSELLING = [
    'Nutrition',
    'Danger signs',
    'Birth preparedness',
    'Breastfeeding',
    'Family planning',
]

export const CHECK_UP: FormSpec = {
    programme: 'Antenatal care',
    stage: 'Check-up',
    sections: [
        {
            name: 'Vital signs',
            fields: [
                positive('Systolic blood pressure (mmHg)', {
                    compulsory: true,
                    saved: '118',
                }),
                positive('Diastolic blood pressure (mmHg)', {
                    compulsory: true,
                    saved: '76',
                }),
                number('Weight (kg)', { saved: '64.5' }),
                number('Temperature (°C)', { saved: '36.8' }),
                positive('Pulse (bpm)'),
            ],
        },
        {
            name: 'Pregnancy',
            fields: [
                positive('Gestational age (weeks)', { compulsory: true }),
                number('Fundal height (cm)'),
                positive('Fetal heart rate (bpm)'),
                yesNo('Fetal movements felt'),
                choice('Fetal presentation', [
                    'Cephalic',
                    'Breech',
                    'Transverse',
                    'Not yet known',
                ]),
            ],
        },
        {
            name: 'Danger signs',
            fields: [
                yesNo('No danger signs'),
                yesNo('Vaginal bleeding'),
                yesNo('Severe headache or blurred vision'),
                yesNo('Swelling of face or hands'),
                yesNo('Fever'),
                longText('Danger signs noted'),
            ],
        },
        {
            name: 'Plan',
            fields: [
                choice('Counselling given', ANC_COUNSELLING),
                tick('Iron and folic acid given'),
                date('Next visit date'),
                longText('Notes'),
            ],
        },
    ],
    rules: {
        warn: {
            field: 'Systolic blood pressure (mmHg)',
            above: 140,
            message: 'Systolic pressure over 140: check for pre-eclampsia',
        },
        hide: { when: 'No danger signs', field: 'Danger signs noted' },
    },
}

export const LAB_RESULTS: FormSpec = {
    programme: 'Antenatal care',
    stage: 'Lab results',
    sections: [
        {
            name: 'Blood',
            fields: [
                number('Haemoglobin (g/dL)', { compulsory: true }),
                choice('Blood group', BLOOD_GROUP),
                choice('Rhesus factor', RHESUS),
                date('Sample taken on'),
            ],
        },
        {
            name: 'Screening',
            fields: [
                choice('HIV test result', HIV_RESULT, { compulsory: true }),
                choice('Syphilis test result', RAPID_RESULT),
                choice('Hepatitis B test result', RAPID_RESULT),
                choice('Urine protein', DIPSTICK),
                choice('Urine glucose', DIPSTICK),
            ],
        },
    ],
    rules: {
        warn: {
            field: 'Haemoglobin (g/dL)',
            below: 11,
            message: 'Haemoglobin under 11 g/dL: treat for anaemia',
        },
    },
}

export const ULTRASOUND: FormSpec = {
    programme: 'Antenatal care',
    stage: 'Ultrasound',
    sections: [
        {
            name: 'Dating',
            fields: [
                positive('Gestational age by scan (weeks)', {
                    compulsory: true,
                }),
                date('Estimated due date'),
                positive('Number of fetuses'),
                choice('Placenta position', [
                    'Anterior',
                    'Posterior',
                    'Fundal',
                    'Low-lying',
                    'Praevia',
                ]),
            ],
        },
        {
            name: 'Findings',
            fields: [
                yesNo('Fetal heart activity seen'),
                choice('Fetal presentation', [
                    'Cephalic',
                    'Breech',
                    'Transverse',
                ]),
                choice('Amniotic fluid', ['Normal', 'Reduced', 'Increased']),
                longText('Findings'),
            ],
        },
    ],
}

export const VACCINE: FormSpec = {
    programme: 'Immunisation',
    stage: 'Vaccine',
    sections: [
        {
            fields: [
                choice(
                    'Vaccine given',
                    [
                        'BCG',
                        'OPV',
                        'Pentavalent',
                        'PCV',
                        'Rotavirus',
                        'Measles-rubella',
                        'Yellow fever',
                        'Td',
                    ],
                    { compulsory: true, saved: 'TD' }
                ),
                choice(
                    'Dose',
                    ['Birth dose', 'Dose 1', 'Dose 2', 'Dose 3', 'Booster'],
                    { saved: 'DOSE_2' }
                ),
                text('Batch number', { saved: 'TD24-0817' }),
                choice('Site', [
                    'Left arm',
                    'Right arm',
                    'Left thigh',
                    'Right thigh',
                    'Mouth',
                ]),
            ],
        },
    ],
}

export const ASSESSMENT: FormSpec = {
    programme: 'Nutrition',
    stage: 'Assessment',
    sections: [
        {
            name: 'Anthropometry',
            fields: [
                number('Weight (kg)', { compulsory: true }),
                number('Height (cm)'),
                positive('MUAC (mm)', { compulsory: true }),
                choice('Bilateral oedema', OEDEMA),
            ],
        },
        {
            name: 'Assessment',
            fields: [
                yesNo('Appetite test passed'),
                choice('Nutrition status', ['Normal', 'MAM', 'SAM'], {
                    compulsory: true,
                }),
                tick('Feeding counselling given'),
                longText('Notes'),
            ],
        },
    ],
    rules: {
        warn: {
            field: 'MUAC (mm)',
            below: 115,
            message: 'MUAC under 115 mm: severe acute malnutrition',
        },
    },
}

/** `form` as stored at today's visit: its fields' `saved` values, with `values` (by field name) over them. */
export const stored = (
    form: FormSpec,
    {
        values = {},
        completed,
        note,
    }: {
        values?: Readonly<Record<string, string>>
        completed?: boolean
        note?: string
    } = {}
) =>
    ({
        ...form,
        saved: true,
        completed,
        note,
        sections: form.sections.map((section) => ({
            ...section,
            fields: section.fields.map((field) => {
                const value = values[field.name]
                return value === undefined ? field : { ...field, saved: value }
            }),
        })),
    }) satisfies FormSpec
