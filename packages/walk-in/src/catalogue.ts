// The Walk-in Clinic, declared: its places, the person, one programme whose stages are the forms a visit is built
// from, the rules those forms run, and the visits the app offers to start. The metadata build, the seed and the app
// all read this file; ids come from `uid(kind, code)`.

export type ValueType =
    | 'TEXT'
    | 'LONG_TEXT'
    | 'NUMBER'
    | 'INTEGER_POSITIVE'
    | 'INTEGER_ZERO_OR_POSITIVE'
    | 'BOOLEAN'
    | 'TRUE_ONLY'
    | 'DATE'
    | 'PHONE_NUMBER'

export interface OptionSetDef {
    code: string
    name: string
    options: readonly (readonly [code: string, name: string])[]
}

/** One band of a legend: from `min` up to, not including, `max`. */
export type LegendBand = readonly [
    min: number,
    max: number,
    name: string,
    color: string,
]

export interface FieldDef {
    code: string
    /** What the form shows, unit included. */
    name: string
    valueType: ValueType
    optionSet?: OptionSetDef
    legend?: readonly LegendBand[]
    compulsory?: boolean
}

export interface SectionDef {
    name: string
    fields: readonly FieldDef[]
}

export interface StageDef {
    code: string
    name: string
    description: string
    sections: readonly SectionDef[]
}

/** A program rule on one stage. `condition` and `data` name data elements as `#{CODE}`. */
export interface RuleDef {
    code: string
    stage: string
    name: string
    condition: string
    actions: readonly (
        | { type: 'SHOWWARNING'; field: string; text: string }
        | { type: 'HIDEFIELD'; field: string }
        | { type: 'ASSIGN'; field: string; data: string }
        | { type: 'SETMANDATORYFIELD'; field: string }
    )[]
}

const GREEN = '#2e7d32'
const AMBER = '#f9a825'
const RED = '#c62828'
const BLUE = '#1565c0'

const set = (
    code: string,
    name: string,
    options: readonly (readonly [string, string])[]
): OptionSetDef => ({ code, name, options })

// --- Places -----------------------------------------------------------------------------------------------------

export const COUNTRY = { code: 'KES', name: 'Kestrava' } as const
export const DISTRICT = {
    code: 'KES_TESSALY',
    name: 'Tessaly District',
} as const
export const CLINICS = [
    { code: 'HARROW', name: 'Harrow Bridge Health Centre' },
    { code: 'LINDALE', name: 'Lindale Clinic' },
    { code: 'PORTAVEN', name: 'Port Aven Health Centre' },
    { code: 'STONEFLD', name: 'Stonefield Health Post' },
] as const

// --- The person -------------------------------------------------------------------------------------------------

export const PERSON = 'WLK_PERSON'

export const SEX = set('WLK_SEX', 'Sex', [
    ['FEMALE', 'Female'],
    ['MALE', 'Male'],
])

export const ATTR = {
    CLINIC_NUMBER: 'WLK_CLINIC_NUMBER',
    FIRST_NAME: 'WLK_FIRST_NAME',
    LAST_NAME: 'WLK_LAST_NAME',
    SEX: 'WLK_SEX',
    DOB: 'WLK_DOB',
    PHONE: 'WLK_PHONE',
    VILLAGE: 'WLK_VILLAGE',
    ALLERGIES: 'WLK_ALLERGIES',
    CONDITIONS: 'WLK_CONDITIONS',
} as const

export interface AttributeDef {
    code: string
    name: string
    valueType: ValueType
    optionSet?: OptionSetDef
    mandatory?: boolean
    searchable?: boolean
    /** A generated, unique value: `ORG_UNIT_CODE` then a sequence. */
    generated?: boolean
}

export const ATTRIBUTES: readonly AttributeDef[] = [
    {
        code: ATTR.CLINIC_NUMBER,
        name: 'Clinic number',
        valueType: 'TEXT',
        generated: true,
        searchable: true,
    },
    {
        code: ATTR.FIRST_NAME,
        name: 'First name',
        valueType: 'TEXT',
        mandatory: true,
    },
    {
        code: ATTR.LAST_NAME,
        name: 'Last name',
        valueType: 'TEXT',
        mandatory: true,
        searchable: true,
    },
    {
        code: ATTR.SEX,
        name: 'Sex',
        valueType: 'TEXT',
        optionSet: SEX,
        mandatory: true,
    },
    {
        code: ATTR.DOB,
        name: 'Date of birth',
        valueType: 'DATE',
        mandatory: true,
        searchable: true,
    },
    {
        code: ATTR.PHONE,
        name: 'Phone',
        valueType: 'PHONE_NUMBER',
        searchable: true,
    },
    { code: ATTR.VILLAGE, name: 'Village or neighbourhood', valueType: 'TEXT' },
    { code: ATTR.ALLERGIES, name: 'Allergies', valueType: 'TEXT' },
    {
        code: ATTR.CONDITIONS,
        name: 'Long-term conditions',
        valueType: 'TEXT',
    },
]

// --- Option sets ------------------------------------------------------------------------------------------------

const COMPLAINT = set('WLK_COMPLAINT', 'Main complaint', [
    ['FEVER', 'Fever'],
    ['COUGH', 'Cough or difficulty breathing'],
    ['DIARRHOEA', 'Diarrhoea or vomiting'],
    ['ABDOMINAL_PAIN', 'Abdominal pain'],
    ['HEADACHE', 'Headache'],
    ['INJURY', 'Injury or wound'],
    ['SKIN', 'Skin problem'],
    ['URINARY', 'Pain passing urine'],
    ['JOINT_PAIN', 'Joint or back pain'],
    ['EYE_EAR', 'Eye or ear problem'],
    ['REVIEW', 'Review of a long-term condition'],
    ['CHECKUP', 'General check-up'],
    ['OTHER', 'Other'],
])

const APPEARANCE = set('WLK_APPEARANCE', 'General appearance', [
    ['WELL', 'Looks well'],
    ['UNWELL', 'Unwell'],
    ['VERY_UNWELL', 'Very unwell'],
])

const FINDING = set('WLK_FINDING', 'Examination finding', [
    ['NORMAL', 'Normal'],
    ['ABNORMAL', 'Abnormal'],
    ['NOT_EXAMINED', 'Not examined'],
])

const MALARIA_TEST = set('WLK_MALARIA_TEST', 'Malaria test type', [
    ['RDT', 'Rapid test'],
    ['MICROSCOPY', 'Microscopy'],
])

const MALARIA_RESULT = set('WLK_MALARIA_RESULT', 'Malaria test result', [
    ['POSITIVE', 'Positive'],
    ['NEGATIVE', 'Negative'],
    ['INVALID', 'Invalid, repeat the test'],
])

const MALARIA_SPECIES = set('WLK_MALARIA_SPECIES', 'Malaria species', [
    ['PF', 'P. falciparum'],
    ['PV', 'P. vivax'],
    ['MIXED', 'Mixed'],
])

const DIPSTICK = set('WLK_DIPSTICK', 'Dipstick result', [
    ['NEGATIVE', 'Negative'],
    ['TRACE', 'Trace'],
    ['PLUS_1', '+'],
    ['PLUS_2', '++'],
    ['PLUS_3', '+++'],
])

const POS_NEG = set('WLK_POS_NEG', 'Positive or negative', [
    ['POSITIVE', 'Positive'],
    ['NEGATIVE', 'Negative'],
])

export const DIAGNOSIS = set('WLK_DIAGNOSIS', 'Diagnosis', [
    ['MALARIA', 'Malaria, uncomplicated'],
    ['MALARIA_SEVERE', 'Malaria, severe'],
    ['URTI', 'Common cold or sore throat'],
    ['PNEUMONIA', 'Pneumonia'],
    ['ASTHMA', 'Asthma'],
    ['DIARRHOEA', 'Diarrhoea without dehydration'],
    ['DIARRHOEA_DEHYDRATION', 'Diarrhoea with dehydration'],
    ['UTI', 'Urinary tract infection'],
    ['HYPERTENSION', 'Hypertension'],
    ['DIABETES', 'Diabetes, type 2'],
    ['ANAEMIA', 'Anaemia'],
    ['GASTRITIS', 'Gastritis or heartburn'],
    ['SKIN_INFECTION', 'Skin infection'],
    ['SCABIES', 'Scabies'],
    ['WOUND', 'Wound or laceration'],
    ['SPRAIN', 'Sprain or strain'],
    ['BURN', 'Burn'],
    ['CONJUNCTIVITIS', 'Conjunctivitis'],
    ['OTITIS', 'Ear infection'],
    ['BACK_PAIN', 'Back pain'],
    ['WORMS', 'Intestinal worms'],
    ['HEALTHY', 'No illness found'],
    ['OTHER', 'Other'],
])

const CERTAINTY = set('WLK_CERTAINTY', 'Diagnosis certainty', [
    ['CONFIRMED', 'Confirmed'],
    ['PRESUMED', 'Presumed'],
])

const OUTCOME = set('WLK_OUTCOME', 'Outcome of the visit', [
    ['HOME', 'Sent home'],
    ['OBSERVATION', 'Kept for observation'],
    ['REFERRED', 'Referred'],
])

export const MEDICINE = set('WLK_MEDICINE', 'Medicine', [
    ['PARACETAMOL', 'Paracetamol 500 mg'],
    ['IBUPROFEN', 'Ibuprofen 400 mg'],
    ['AMOXICILLIN', 'Amoxicillin 500 mg'],
    ['AMOXICILLIN_SYRUP', 'Amoxicillin syrup 125 mg/5 ml'],
    ['COTRIMOXAZOLE', 'Co-trimoxazole 480 mg'],
    ['CIPROFLOXACIN', 'Ciprofloxacin 500 mg'],
    ['METRONIDAZOLE', 'Metronidazole 400 mg'],
    ['ARTEMETHER_LUMEFANTRINE', 'Artemether-lumefantrine 20/120 mg'],
    ['ORS', 'Oral rehydration salts'],
    ['ZINC', 'Zinc 20 mg'],
    ['AMLODIPINE', 'Amlodipine 5 mg'],
    ['HYDROCHLOROTHIAZIDE', 'Hydrochlorothiazide 25 mg'],
    ['ENALAPRIL', 'Enalapril 5 mg'],
    ['METFORMIN', 'Metformin 500 mg'],
    ['SALBUTAMOL', 'Salbutamol inhaler'],
    ['FERROUS_FOLIC', 'Iron and folic acid'],
    ['ALBENDAZOLE', 'Albendazole 400 mg'],
    ['OMEPRAZOLE', 'Omeprazole 20 mg'],
    ['CHLORPHENAMINE', 'Chlorphenamine 4 mg'],
    ['TETRACYCLINE_EYE', 'Tetracycline eye ointment'],
    ['BENZYL_BENZOATE', 'Benzyl benzoate lotion'],
])

const FREQUENCY = set('WLK_FREQUENCY', 'How often', [
    ['ONCE', 'Once only'],
    ['OD', 'Once a day'],
    ['BD', 'Twice a day'],
    ['TDS', 'Three times a day'],
    ['QDS', 'Four times a day'],
    ['PRN', 'When needed'],
])

const PROCEDURE = set('WLK_PROCEDURE', 'Procedure', [
    ['DRESSING', 'Cleaning and dressing'],
    ['SUTURING', 'Suturing'],
    ['SUTURE_REMOVAL', 'Suture removal'],
    ['INCISION_DRAINAGE', 'Incision and drainage'],
    ['INJECTION', 'Injection'],
    ['NEBULISATION', 'Nebulisation'],
    ['SPLINT', 'Splint or sling'],
    ['EAR_SYRINGE', 'Ear syringing'],
])

const URGENCY = set('WLK_URGENCY', 'Urgency', [
    ['EMERGENCY', 'Emergency'],
    ['URGENT', 'Urgent, within days'],
    ['ROUTINE', 'Routine'],
])

const REFERRED_TO = set('WLK_REFERRED_TO', 'Referred to', [
    ['DISTRICT_HOSPITAL', 'Tessaly District Hospital'],
    ['EYE_CLINIC', 'Eye clinic'],
    ['DENTAL', 'Dental clinic'],
    ['TB_CLINIC', 'TB clinic'],
    ['MATERNITY', 'Maternity unit'],
    ['MENTAL_HEALTH', 'Mental health service'],
    ['PHYSIOTHERAPY', 'Physiotherapy'],
])

const CONDITION_LEAVING = set('WLK_CONDITION_LEAVING', 'Condition on leaving', [
    ['IMPROVED', 'Improved'],
    ['UNCHANGED', 'Unchanged'],
    ['WORSE', 'Worse'],
])

const ADHERENCE = set('WLK_ADHERENCE', 'Taking medicines', [
    ['ALL', 'Takes all doses'],
    ['MOST', 'Misses a few doses'],
    ['POOR', 'Often misses doses'],
    ['STOPPED', 'Stopped taking them'],
])

const TOPIC = set('WLK_TOPIC', 'Health education topic', [
    ['NUTRITION', 'Food and nutrition'],
    ['HYGIENE', 'Handwashing and safe water'],
    ['BED_NETS', 'Sleeping under a bed net'],
    ['MEDICINES', 'Taking medicines as prescribed'],
    ['TOBACCO_ALCOHOL', 'Tobacco and alcohol'],
    ['EXERCISE', 'Exercise and salt'],
    ['FAMILY_PLANNING', 'Family planning'],
    ['DANGER_SIGNS', 'When to come back'],
])

// --- The forms --------------------------------------------------------------------------------------------------

export const PROGRAM = { code: 'WLK', name: 'Clinic care' } as const

export const STAGE = {
    VITALS: 'WLK_VITALS',
    REASON: 'WLK_REASON',
    EXAM: 'WLK_EXAM',
    MALARIA: 'WLK_MALARIA',
    LAB: 'WLK_LAB',
    DIAGNOSIS: 'WLK_DIAGNOSIS',
    MEDICINES: 'WLK_MEDICINES',
    PROCEDURE: 'WLK_PROCEDURE',
    CHRONIC: 'WLK_CHRONIC',
    EDUCATION: 'WLK_EDUCATION',
    REFERRAL: 'WLK_REFERRAL',
    GOING_HOME: 'WLK_GOING_HOME',
} as const

const medicine = (n: number): FieldDef[] => [
    {
        code: `WLK_MED_${n}`,
        name: n === 1 ? 'Medicine' : `Medicine ${n}`,
        valueType: 'TEXT',
        optionSet: MEDICINE,
    },
    {
        code: `WLK_MED_${n}_FREQ`,
        name: 'How often',
        valueType: 'TEXT',
        optionSet: FREQUENCY,
    },
    {
        code: `WLK_MED_${n}_DAYS`,
        name: 'For how many days',
        valueType: 'INTEGER_POSITIVE',
    },
]

const examined = (code: string, name: string): FieldDef[] => [
    { code, name, valueType: 'TEXT', optionSet: FINDING },
    {
        code: `${code}_NOTE`,
        name: `${name}: what was found`,
        valueType: 'TEXT',
    },
]

/** Every stage is repeatable and optional: a visit takes the forms it needs. In the order the add menu lists them. */
export const STAGES: readonly StageDef[] = [
    {
        code: STAGE.VITALS,
        name: 'Vital signs',
        description: 'Weight, temperature, blood pressure, pulse and oxygen',
        sections: [
            {
                name: 'Measurements',
                fields: [
                    {
                        code: 'WLK_WEIGHT',
                        name: 'Weight (kg)',
                        valueType: 'NUMBER',
                    },
                    {
                        code: 'WLK_HEIGHT',
                        name: 'Height (cm)',
                        valueType: 'NUMBER',
                    },
                    {
                        code: 'WLK_BMI',
                        name: 'Body mass index',
                        valueType: 'NUMBER',
                        legend: [
                            [0, 18.5, 'Underweight', AMBER],
                            [18.5, 25, 'Healthy', GREEN],
                            [25, 30, 'Overweight', AMBER],
                            [30, 100, 'Obese', RED],
                        ],
                    },
                    {
                        code: 'WLK_TEMP',
                        name: 'Temperature (°C)',
                        valueType: 'NUMBER',
                        legend: [
                            [30, 35.5, 'Low', BLUE],
                            [35.5, 37.5, 'Normal', GREEN],
                            [37.5, 39, 'Fever', AMBER],
                            [39, 45, 'High fever', RED],
                        ],
                    },
                ],
            },
            {
                name: 'Heart and breathing',
                fields: [
                    {
                        code: 'WLK_BP_SYS',
                        name: 'Blood pressure, systolic (mmHg)',
                        valueType: 'INTEGER_POSITIVE',
                        legend: [
                            [0, 90, 'Low', BLUE],
                            [90, 140, 'Normal', GREEN],
                            [140, 160, 'Raised', AMBER],
                            [160, 300, 'High', RED],
                        ],
                    },
                    {
                        code: 'WLK_BP_DIA',
                        name: 'Blood pressure, diastolic (mmHg)',
                        valueType: 'INTEGER_POSITIVE',
                        legend: [
                            [0, 60, 'Low', BLUE],
                            [60, 90, 'Normal', GREEN],
                            [90, 100, 'Raised', AMBER],
                            [100, 200, 'High', RED],
                        ],
                    },
                    {
                        code: 'WLK_PULSE',
                        name: 'Pulse (beats per minute)',
                        valueType: 'INTEGER_POSITIVE',
                    },
                    {
                        code: 'WLK_RESP_RATE',
                        name: 'Breaths per minute',
                        valueType: 'INTEGER_POSITIVE',
                    },
                    {
                        code: 'WLK_SPO2',
                        name: 'Oxygen saturation (%)',
                        valueType: 'INTEGER_POSITIVE',
                        legend: [
                            [0, 90, 'Very low', RED],
                            [90, 94, 'Low', AMBER],
                            [94, 101, 'Normal', GREEN],
                        ],
                    },
                ],
            },
        ],
    },
    {
        code: STAGE.REASON,
        name: 'Reason for visit',
        description: 'The complaint, how long, and danger signs',
        sections: [
            {
                name: 'Complaint',
                fields: [
                    {
                        code: 'WLK_COMPLAINT',
                        name: 'Main complaint',
                        valueType: 'TEXT',
                        optionSet: COMPLAINT,
                        compulsory: true,
                    },
                    {
                        code: 'WLK_COMPLAINT_DAYS',
                        name: 'For how many days',
                        valueType: 'INTEGER_ZERO_OR_POSITIVE',
                    },
                    {
                        code: 'WLK_HISTORY',
                        name: 'In their own words',
                        valueType: 'LONG_TEXT',
                    },
                ],
            },
            {
                name: 'Danger signs',
                fields: [
                    {
                        code: 'WLK_DANGER_DRINK',
                        name: 'Unable to drink or keeps nothing down',
                        valueType: 'BOOLEAN',
                    },
                    {
                        code: 'WLK_DANGER_CONVULSIONS',
                        name: 'Convulsions',
                        valueType: 'BOOLEAN',
                    },
                    {
                        code: 'WLK_DANGER_DROWSY',
                        name: 'Drowsy or hard to wake',
                        valueType: 'BOOLEAN',
                    },
                ],
            },
        ],
    },
    {
        code: STAGE.EXAM,
        name: 'Examination',
        description: 'General appearance and findings by system',
        sections: [
            {
                name: 'General',
                fields: [
                    {
                        code: 'WLK_APPEARANCE',
                        name: 'General appearance',
                        valueType: 'TEXT',
                        optionSet: APPEARANCE,
                    },
                    {
                        code: 'WLK_PALLOR',
                        name: 'Pallor',
                        valueType: 'BOOLEAN',
                    },
                    {
                        code: 'WLK_DEHYDRATION',
                        name: 'Signs of dehydration',
                        valueType: 'BOOLEAN',
                    },
                ],
            },
            {
                name: 'By system',
                fields: [
                    ...examined('WLK_EX_CHEST', 'Chest'),
                    ...examined('WLK_EX_ABDOMEN', 'Abdomen'),
                    ...examined('WLK_EX_ENT', 'Ear, nose and throat'),
                    ...examined('WLK_EX_SKIN', 'Skin'),
                ],
            },
            {
                name: 'Other findings',
                fields: [
                    {
                        code: 'WLK_EX_OTHER',
                        name: 'Other findings',
                        valueType: 'LONG_TEXT',
                    },
                ],
            },
        ],
    },
    {
        code: STAGE.MALARIA,
        name: 'Malaria test',
        description: 'Rapid test or microscopy, and the result',
        sections: [
            {
                name: 'Test',
                fields: [
                    {
                        code: 'WLK_MALARIA_TEST',
                        name: 'Test',
                        valueType: 'TEXT',
                        optionSet: MALARIA_TEST,
                    },
                    {
                        code: 'WLK_MALARIA_RESULT',
                        name: 'Result',
                        valueType: 'TEXT',
                        optionSet: MALARIA_RESULT,
                        compulsory: true,
                    },
                    {
                        code: 'WLK_MALARIA_SPECIES',
                        name: 'Species',
                        valueType: 'TEXT',
                        optionSet: MALARIA_SPECIES,
                    },
                ],
            },
        ],
    },
    {
        code: STAGE.LAB,
        name: 'Laboratory tests',
        description: 'Haemoglobin, blood glucose, urine and pregnancy test',
        sections: [
            {
                name: 'Blood',
                fields: [
                    {
                        code: 'WLK_HB',
                        name: 'Haemoglobin (g/dL)',
                        valueType: 'NUMBER',
                        legend: [
                            [0, 7, 'Severe anaemia', RED],
                            [7, 11, 'Anaemia', AMBER],
                            [11, 25, 'Normal', GREEN],
                        ],
                    },
                    {
                        code: 'WLK_GLUCOSE',
                        name: 'Blood glucose (mmol/L)',
                        valueType: 'NUMBER',
                        legend: [
                            [0, 3.9, 'Low', BLUE],
                            [3.9, 7.8, 'Normal', GREEN],
                            [7.8, 11.1, 'Raised', AMBER],
                            [11.1, 50, 'High', RED],
                        ],
                    },
                    {
                        code: 'WLK_GLUCOSE_FASTING',
                        name: 'Fasting sample',
                        valueType: 'BOOLEAN',
                    },
                ],
            },
            {
                name: 'Urine',
                fields: [
                    {
                        code: 'WLK_URINE_PROTEIN',
                        name: 'Urine protein',
                        valueType: 'TEXT',
                        optionSet: DIPSTICK,
                    },
                    {
                        code: 'WLK_URINE_GLUCOSE',
                        name: 'Urine glucose',
                        valueType: 'TEXT',
                        optionSet: DIPSTICK,
                    },
                    {
                        code: 'WLK_URINE_NITRITE',
                        name: 'Urine nitrite',
                        valueType: 'TEXT',
                        optionSet: POS_NEG,
                    },
                    {
                        code: 'WLK_PREGNANCY_TEST',
                        name: 'Pregnancy test',
                        valueType: 'TEXT',
                        optionSet: POS_NEG,
                    },
                ],
            },
        ],
    },
    {
        code: STAGE.DIAGNOSIS,
        name: 'Diagnosis and plan',
        description: 'What it is, how sure, and what happens next',
        sections: [
            {
                name: 'Diagnosis',
                fields: [
                    {
                        code: 'WLK_DIAGNOSIS',
                        name: 'Diagnosis',
                        valueType: 'TEXT',
                        optionSet: DIAGNOSIS,
                        compulsory: true,
                    },
                    {
                        code: 'WLK_DIAGNOSIS_OTHER',
                        name: 'Which other diagnosis',
                        valueType: 'TEXT',
                    },
                    {
                        code: 'WLK_CERTAINTY',
                        name: 'Confirmed or presumed',
                        valueType: 'TEXT',
                        optionSet: CERTAINTY,
                    },
                    {
                        code: 'WLK_DIAGNOSIS_2',
                        name: 'Second diagnosis',
                        valueType: 'TEXT',
                        optionSet: DIAGNOSIS,
                    },
                ],
            },
            {
                name: 'Plan',
                fields: [
                    { code: 'WLK_PLAN', name: 'Plan', valueType: 'LONG_TEXT' },
                    {
                        code: 'WLK_OUTCOME',
                        name: 'Outcome of the visit',
                        valueType: 'TEXT',
                        optionSet: OUTCOME,
                    },
                ],
            },
        ],
    },
    {
        code: STAGE.MEDICINES,
        name: 'Medicines given',
        description: 'Up to three medicines, with how often and for how long',
        sections: [
            { name: 'First medicine', fields: medicine(1) },
            { name: 'Second medicine', fields: medicine(2) },
            { name: 'Third medicine', fields: medicine(3) },
            {
                name: 'Explained',
                fields: [
                    {
                        code: 'WLK_MED_EXPLAINED',
                        name: 'How to take them was explained',
                        valueType: 'TRUE_ONLY',
                    },
                ],
            },
        ],
    },
    {
        code: STAGE.PROCEDURE,
        name: 'Wound care and procedures',
        description: 'Dressings, suturing, injections and other procedures',
        sections: [
            {
                name: 'Procedure',
                fields: [
                    {
                        code: 'WLK_PROCEDURE',
                        name: 'Procedure',
                        valueType: 'TEXT',
                        optionSet: PROCEDURE,
                        compulsory: true,
                    },
                    {
                        code: 'WLK_PROCEDURE_SITE',
                        name: 'Where on the body',
                        valueType: 'TEXT',
                    },
                    {
                        code: 'WLK_SUTURES',
                        name: 'Number of sutures',
                        valueType: 'INTEGER_POSITIVE',
                    },
                    {
                        code: 'WLK_TETANUS',
                        name: 'Tetanus vaccine given',
                        valueType: 'BOOLEAN',
                    },
                    {
                        code: 'WLK_PROCEDURE_NOTE',
                        name: 'Notes',
                        valueType: 'LONG_TEXT',
                    },
                ],
            },
        ],
    },
    {
        code: STAGE.CHRONIC,
        name: 'Long-term condition review',
        description: 'Hypertension, diabetes or asthma follow-up',
        sections: [
            {
                name: 'Since the last visit',
                fields: [
                    {
                        code: 'WLK_ADHERENCE',
                        name: 'Taking medicines',
                        valueType: 'TEXT',
                        optionSet: ADHERENCE,
                    },
                    {
                        code: 'WLK_SIDE_EFFECTS',
                        name: 'Side effects',
                        valueType: 'TEXT',
                    },
                    {
                        code: 'WLK_SMOKES',
                        name: 'Smokes tobacco',
                        valueType: 'BOOLEAN',
                    },
                ],
            },
            {
                name: 'Checks',
                fields: [
                    {
                        code: 'WLK_FEET_CHECKED',
                        name: 'Feet checked',
                        valueType: 'BOOLEAN',
                    },
                    {
                        code: 'WLK_VISION_CHANGE',
                        name: 'Change in vision',
                        valueType: 'BOOLEAN',
                    },
                    {
                        code: 'WLK_CHRONIC_NOTE',
                        name: 'Notes',
                        valueType: 'LONG_TEXT',
                    },
                ],
            },
        ],
    },
    {
        code: STAGE.EDUCATION,
        name: 'Health education',
        description: 'What was talked through',
        sections: [
            {
                name: 'Talked through',
                fields: [
                    {
                        code: 'WLK_TOPIC',
                        name: 'Topic',
                        valueType: 'TEXT',
                        optionSet: TOPIC,
                    },
                    {
                        code: 'WLK_TOPIC_2',
                        name: 'Second topic',
                        valueType: 'TEXT',
                        optionSet: TOPIC,
                    },
                    {
                        code: 'WLK_EDUCATION_NOTE',
                        name: 'Notes',
                        valueType: 'LONG_TEXT',
                    },
                ],
            },
        ],
    },
    {
        code: STAGE.REFERRAL,
        name: 'Referral',
        description: 'Where to, why and how urgent',
        sections: [
            {
                name: 'Referral',
                fields: [
                    {
                        code: 'WLK_REFERRED_TO',
                        name: 'Referred to',
                        valueType: 'TEXT',
                        optionSet: REFERRED_TO,
                        compulsory: true,
                    },
                    {
                        code: 'WLK_URGENCY',
                        name: 'Urgency',
                        valueType: 'TEXT',
                        optionSet: URGENCY,
                    },
                    {
                        code: 'WLK_REFERRAL_REASON',
                        name: 'Reason for referral',
                        valueType: 'LONG_TEXT',
                    },
                    {
                        code: 'WLK_TRANSPORT',
                        name: 'Transport arranged',
                        valueType: 'BOOLEAN',
                    },
                ],
            },
        ],
    },
    {
        code: STAGE.GOING_HOME,
        name: 'Going home',
        description: 'Condition on leaving, advice and when to come back',
        sections: [
            {
                name: 'On leaving',
                fields: [
                    {
                        code: 'WLK_CONDITION_LEAVING',
                        name: 'Condition on leaving',
                        valueType: 'TEXT',
                        optionSet: CONDITION_LEAVING,
                    },
                    {
                        code: 'WLK_ADVICE',
                        name: 'Advice given',
                        valueType: 'LONG_TEXT',
                    },
                    {
                        code: 'WLK_RETURN_SIGNS',
                        name: 'When to come back was explained',
                        valueType: 'TRUE_ONLY',
                    },
                ],
            },
            {
                name: 'Coming back',
                fields: [
                    {
                        code: 'WLK_FOLLOW_UP',
                        name: 'Follow-up needed',
                        valueType: 'BOOLEAN',
                    },
                    {
                        code: 'WLK_FOLLOW_UP_DATE',
                        name: 'Come back on',
                        valueType: 'DATE',
                    },
                ],
            },
        ],
    },
]

// --- Rules ------------------------------------------------------------------------------------------------------

export const RULES: readonly RuleDef[] = [
    {
        code: 'WLK_R_BMI',
        stage: STAGE.VITALS,
        name: 'Work out the body mass index',
        condition:
            'd2:hasValue(#{WLK_WEIGHT}) && d2:hasValue(#{WLK_HEIGHT}) && #{WLK_HEIGHT} > 0',
        actions: [
            {
                type: 'ASSIGN',
                field: 'WLK_BMI',
                data: 'd2:round(#{WLK_WEIGHT} * 100000 / (#{WLK_HEIGHT} * #{WLK_HEIGHT})) / 10',
            },
        ],
    },
    {
        code: 'WLK_R_FEVER',
        stage: STAGE.VITALS,
        name: 'Fever',
        condition: 'd2:hasValue(#{WLK_TEMP}) && #{WLK_TEMP} >= 37.5',
        actions: [
            {
                type: 'SHOWWARNING',
                field: 'WLK_TEMP',
                text: 'Fever. Test for malaria.',
            },
        ],
    },
    {
        code: 'WLK_R_BP',
        stage: STAGE.VITALS,
        name: 'Raised blood pressure',
        condition:
            '(d2:hasValue(#{WLK_BP_SYS}) && #{WLK_BP_SYS} >= 140) || (d2:hasValue(#{WLK_BP_DIA}) && #{WLK_BP_DIA} >= 90)',
        actions: [
            {
                type: 'SHOWWARNING',
                field: 'WLK_BP_SYS',
                text: 'Raised blood pressure. Measure again after five minutes of rest.',
            },
        ],
    },
    {
        code: 'WLK_R_SPO2',
        stage: STAGE.VITALS,
        name: 'Low oxygen',
        condition: 'd2:hasValue(#{WLK_SPO2}) && #{WLK_SPO2} < 92',
        actions: [
            {
                type: 'SHOWWARNING',
                field: 'WLK_SPO2',
                text: 'Low oxygen. Assess now and consider referral.',
            },
        ],
    },
    {
        code: 'WLK_R_DANGER',
        stage: STAGE.REASON,
        name: 'A danger sign',
        condition:
            '#{WLK_DANGER_DRINK} == true || #{WLK_DANGER_CONVULSIONS} == true || #{WLK_DANGER_DROWSY} == true',
        actions: [
            {
                type: 'SHOWWARNING',
                field: 'WLK_COMPLAINT',
                text: 'Danger sign present. See urgently.',
            },
        ],
    },
    {
        code: 'WLK_R_SPECIES',
        stage: STAGE.MALARIA,
        name: 'Species only for a positive test',
        condition: "#{WLK_MALARIA_RESULT} != 'POSITIVE'",
        actions: [{ type: 'HIDEFIELD', field: 'WLK_MALARIA_SPECIES' }],
    },
    {
        code: 'WLK_R_MALARIA_POSITIVE',
        stage: STAGE.MALARIA,
        name: 'Positive malaria test',
        condition: "#{WLK_MALARIA_RESULT} == 'POSITIVE'",
        actions: [
            {
                type: 'SHOWWARNING',
                field: 'WLK_MALARIA_RESULT',
                text: 'Positive. Start treatment today.',
            },
        ],
    },
    {
        code: 'WLK_R_HB',
        stage: STAGE.LAB,
        name: 'Severe anaemia',
        condition: 'd2:hasValue(#{WLK_HB}) && #{WLK_HB} < 7',
        actions: [
            {
                type: 'SHOWWARNING',
                field: 'WLK_HB',
                text: 'Severe anaemia. Refer.',
            },
        ],
    },
    {
        code: 'WLK_R_GLUCOSE',
        stage: STAGE.LAB,
        name: 'High blood glucose',
        condition: 'd2:hasValue(#{WLK_GLUCOSE}) && #{WLK_GLUCOSE} >= 11.1',
        actions: [
            {
                type: 'SHOWWARNING',
                field: 'WLK_GLUCOSE',
                text: 'High blood glucose.',
            },
        ],
    },
    {
        code: 'WLK_R_DIAGNOSIS_OTHER',
        stage: STAGE.DIAGNOSIS,
        name: 'Name another diagnosis only for Other',
        condition: "#{WLK_DIAGNOSIS} != 'OTHER'",
        actions: [{ type: 'HIDEFIELD', field: 'WLK_DIAGNOSIS_OTHER' }],
    },
    {
        code: 'WLK_R_SUTURES',
        stage: STAGE.PROCEDURE,
        name: 'Count sutures only when suturing',
        condition: "#{WLK_PROCEDURE} != 'SUTURING'",
        actions: [{ type: 'HIDEFIELD', field: 'WLK_SUTURES' }],
    },
    {
        code: 'WLK_R_FOLLOW_UP_DATE',
        stage: STAGE.GOING_HOME,
        name: 'A date only when follow-up is needed',
        condition: '#{WLK_FOLLOW_UP} != true',
        actions: [{ type: 'HIDEFIELD', field: 'WLK_FOLLOW_UP_DATE' }],
    },
    {
        code: 'WLK_R_FOLLOW_UP_REQUIRED',
        stage: STAGE.GOING_HOME,
        name: 'Follow-up needs a date',
        condition: '#{WLK_FOLLOW_UP} == true',
        actions: [{ type: 'SETMANDATORYFIELD', field: 'WLK_FOLLOW_UP_DATE' }],
    },
]

// --- Visits the app offers to start -----------------------------------------------------------------------------

export interface VisitTemplate {
    id: string
    name: string
    description: string
    /** Stage codes, in page order. None: the visit opens on the add menu. */
    stages: readonly string[]
}

export const VISIT_TEMPLATES: readonly VisitTemplate[] = [
    {
        id: 'check-up',
        name: 'Check-up',
        description: 'Vital signs, examination, diagnosis and plan',
        stages: [STAGE.VITALS, STAGE.EXAM, STAGE.DIAGNOSIS],
    },
    {
        id: 'going-home',
        name: 'Going home',
        description: 'Medicines given and going home',
        stages: [STAGE.MEDICINES, STAGE.GOING_HOME],
    },
    {
        id: 'open',
        name: 'Other visit',
        description: 'Choose the forms as you go',
        stages: [],
    },
]

/** What a person's page charts over time, by data element code. */
export const OBSERVATIONS = [
    'WLK_WEIGHT',
    'WLK_BP_SYS',
    'WLK_BP_DIA',
    'WLK_TEMP',
    'WLK_SPO2',
    'WLK_GLUCOSE',
    'WLK_HB',
] as const
