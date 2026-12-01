import type { FormSpec } from './labData'
import {
    ANC_COUNSELLING,
    BLOOD_GROUP,
    choice,
    count,
    date,
    DIPSTICK,
    HIV_RESULT,
    longText,
    number,
    OEDEMA,
    positive,
    RAPID_RESULT,
    RHESUS,
    text,
    tick,
    yesNo,
} from './labForms'

// The stages of the massive visit: big forms, each in several sections, named as their paper forms are, with the code.

export const BOOKING: FormSpec = {
    programme: 'Antenatal care',
    stage: 'ANC booking (MCH-001A)',
    sections: [
        {
            name: 'About her',
            fields: [
                date('Last menstrual period', { compulsory: true }),
                date('Estimated due date'),
                choice('Marital status', [
                    'Single',
                    'Married',
                    'Living together',
                    'Divorced',
                    'Widowed',
                ]),
                choice('Education', ['None', 'Primary', 'Secondary', 'Higher']),
                text('Occupation'),
                number('Distance to clinic (km)'),
            ],
        },
        {
            name: 'Obstetric history',
            fields: [
                positive('Gravida', { compulsory: true }),
                count('Parity', { compulsory: true }),
                count('Living children'),
                count('Miscarriages'),
                count('Stillbirths'),
                yesNo('Previous caesarean section'),
                yesNo('Previous postpartum haemorrhage'),
                yesNo('Previous pre-eclampsia'),
                date('Date of last birth'),
            ],
        },
        {
            name: 'Medical history',
            fields: [
                yesNo('Hypertension'),
                yesNo('Diabetes'),
                choice('Known HIV status', [
                    'Positive, on ART',
                    'Positive, not on ART',
                    'Negative',
                    'Unknown',
                ]),
                yesNo('Tuberculosis'),
                yesNo('Sickle cell disease'),
                text('Allergies'),
                longText('Current medicines'),
                yesNo('Uses tobacco'),
                yesNo('Drinks alcohol'),
            ],
        },
        {
            name: 'Examination',
            fields: [
                number('Height (cm)'),
                number('Weight (kg)', { compulsory: true }),
                positive('MUAC (mm)'),
                positive('Systolic blood pressure (mmHg)', {
                    compulsory: true,
                }),
                positive('Diastolic blood pressure (mmHg)', {
                    compulsory: true,
                }),
                yesNo('Pallor'),
                choice('Breast examination', [
                    'Normal',
                    'Abnormal',
                    'Not done',
                ]),
                number('Fundal height (cm)'),
            ],
        },
        {
            name: 'Baseline tests',
            fields: [
                number('Haemoglobin (g/dL)'),
                choice('Blood group', BLOOD_GROUP),
                choice('Rhesus factor', RHESUS),
                choice('HIV test result', HIV_RESULT),
                choice('Syphilis test result', RAPID_RESULT),
                choice('Hepatitis B test result', RAPID_RESULT),
                choice('Urine protein', DIPSTICK),
            ],
        },
        {
            name: 'Preventive care',
            fields: [
                count('Td doses before this pregnancy'),
                tick('Td given today'),
                tick('Iron and folic acid given'),
                tick('Insecticide-treated net given'),
                tick('Deworming given'),
            ],
        },
        {
            name: 'Plan',
            fields: [
                choice('Counselling given', ANC_COUNSELLING),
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
    },
}

export const BIRTH_PLAN: FormSpec = {
    programme: 'Antenatal care',
    stage: 'Birth preparedness plan (MCH-004)',
    sections: [
        {
            name: 'Place of birth',
            fields: [
                choice(
                    'Planned place of birth',
                    [
                        'Health centre',
                        'District hospital',
                        'Referral hospital',
                        'Home',
                    ],
                    { compulsory: true }
                ),
                text('Facility name'),
                number('Distance to facility (km)'),
                positive('Travel time (minutes)'),
            ],
        },
        {
            name: 'Support',
            fields: [
                text('Birth companion'),
                choice('Companion is her', [
                    'Partner',
                    'Mother',
                    'Sister',
                    'Friend',
                    'Other',
                ]),
                text('Decides in an emergency'),
                yesNo('Child care arranged'),
            ],
        },
        {
            name: 'Transport and money',
            fields: [
                choice('Transport', [
                    'Ambulance',
                    'Taxi',
                    'Motorbike',
                    'Private car',
                    'On foot',
                ]),
                yesNo('Transport arranged'),
                text('Emergency transport contact'),
                yesNo('Money saved for the birth'),
                count('Amount saved'),
                yesNo('Health insurance'),
                yesNo('Blood donor identified'),
            ],
        },
        {
            name: 'Ready for the birth',
            fields: [
                tick('Clean cloths'),
                tick('Baby clothes'),
                tick('Clean delivery kit'),
                tick('Sanitary pads'),
                yesNo('Knows the danger signs in labour'),
                yesNo('Plans to breastfeed in the first hour'),
                choice('Family planning after birth', [
                    'None',
                    'Implant',
                    'IUD',
                    'Injectable',
                    'Pills',
                    'Tubal ligation',
                    'Lactational amenorrhoea',
                ]),
                longText('Notes'),
            ],
        },
    ],
}

export const CATCH_UP: FormSpec = {
    programme: 'Immunisation',
    stage: 'Catch-up vaccination (EPI-02B)',
    sections: [
        {
            name: 'History',
            fields: [
                yesNo('Vaccination card seen', { compulsory: true }),
                count('Age (months)', { compulsory: true }),
                date('Last vaccination'),
                choice('Why doses were missed', [
                    'Did not know',
                    'Clinic too far',
                    'Child was sick',
                    'Vaccine out of stock',
                    'Caregiver busy',
                    'Other',
                ]),
            ],
        },
        {
            name: 'Doses due',
            fields: [
                yesNo('BCG due'),
                count('OPV doses due'),
                count('Pentavalent doses due'),
                count('PCV doses due'),
                count('Rotavirus doses due'),
                count('Measles-rubella doses due'),
            ],
        },
        {
            name: 'Given today',
            fields: [
                tick('BCG given'),
                choice('OPV dose given', [
                    'Dose 0',
                    'Dose 1',
                    'Dose 2',
                    'Dose 3',
                ]),
                choice('Pentavalent dose given', [
                    'Dose 1',
                    'Dose 2',
                    'Dose 3',
                ]),
                choice('PCV dose given', ['Dose 1', 'Dose 2', 'Dose 3']),
                choice('Rotavirus dose given', ['Dose 1', 'Dose 2']),
                choice('Measles-rubella dose given', ['Dose 1', 'Dose 2']),
                tick('IPV given'),
                tick('Vitamin A given'),
            ],
        },
        {
            name: 'Follow-up',
            fields: [
                yesNo('Reaction after a previous dose'),
                longText('Reaction'),
                date('Next catch-up date'),
                tick('Caregiver told about side effects'),
                longText('Notes'),
            ],
        },
    ],
}

export const GROWTH: FormSpec = {
    programme: 'Nutrition',
    stage: 'Growth monitoring (NUT-03)',
    sections: [
        {
            name: 'Measurements',
            fields: [
                number('Weight (kg)', { compulsory: true }),
                number('Length or height (cm)', { compulsory: true }),
                yesNo('Measured lying down'),
                number('Head circumference (cm)'),
                positive('MUAC (mm)'),
                choice('Bilateral oedema', OEDEMA),
            ],
        },
        {
            name: 'Z-scores',
            fields: [
                number('Weight-for-age (z-score)'),
                number('Length or height-for-age (z-score)'),
                number('Weight-for-length or height (z-score)'),
                choice('Growth trend', [
                    'Growing well',
                    'Faltering',
                    'Losing weight',
                ]),
            ],
        },
        {
            name: 'Development',
            fields: [
                yesNo('Sits without support'),
                yesNo('Walks alone'),
                yesNo('Says single words'),
                longText('Developmental concern'),
            ],
        },
        {
            name: 'Care',
            fields: [
                tick('Vitamin A given'),
                tick('Deworming given'),
                tick('Micronutrient powder given'),
                count('Ready-to-use food sachets given'),
                tick('Referred for treatment'),
                tick('Caregiver counselled'),
                date('Next growth check'),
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

export const FEEDING: FormSpec = {
    programme: 'Nutrition',
    stage: 'Infant and young child feeding (NUT-05)',
    sections: [
        {
            name: 'Breastfeeding',
            fields: [
                yesNo('Breastfed now', { compulsory: true }),
                yesNo('Breastfed in the first hour'),
                yesNo('Exclusively breastfed'),
                count('Breastfeeds a day'),
                choice('Breastfeeding problem', [
                    'None',
                    'Poor attachment',
                    'Sore nipples',
                    'Low milk supply',
                    'Engorgement',
                ]),
            ],
        },
        {
            name: 'Other foods',
            fields: [
                count('Age solids started (months)'),
                count('Meals yesterday'),
                count('Food groups yesterday (of 8)'),
                yesNo('Ate meat, fish or eggs'),
                yesNo('Ate vitamin A-rich fruit or vegetables'),
                yesNo('Has sugary drinks'),
                yesNo('Fed from a bottle'),
            ],
        },
        {
            name: 'Household',
            fields: [
                choice('Main caregiver', [
                    'Mother',
                    'Father',
                    'Grandparent',
                    'Sibling',
                    'Other',
                ]),
                yesNo('Short of food last month'),
                yesNo('Safe drinking water'),
                yesNo('Handwashing station at home'),
                yesNo('Receives food assistance'),
            ],
        },
        {
            name: 'Counselling',
            fields: [
                choice('Counselling topic', [
                    'Breastfeeding',
                    'Complementary feeding',
                    'Responsive feeding',
                    'Hygiene',
                    'Feeding during illness',
                ]),
                tick('Cooking demonstration attended'),
                date('Follow-up date'),
                longText('Notes'),
            ],
        },
    ],
    rules: {
        hide: {
            when: 'Exclusively breastfed',
            field: 'Age solids started (months)',
        },
    },
}
