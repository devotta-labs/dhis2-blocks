import { addDaysIso, todayIso } from '@/components/dhis2-value-types'
import type { LabNetwork } from '../network'
import {
    ASSESSMENT,
    CHECK_UP,
    LAB_RESULTS,
    stored,
    ULTRASOUND,
    VACCINE,
} from './labForms'
import {
    BIRTH_PLAN,
    BOOKING,
    CATCH_UP,
    FEEDING,
    GROWTH,
} from './labMassiveForms'

export type Example =
    | 'small'
    | 'clinic'
    | 'massive'
    | 'reopened'
    | 'startsCare'
    | 'refused'
    | 'stored'
    | 'flagged'

export interface LabSettings {
    example: Example
    /** The canvas records the visit with `VisitForm`, or reads what is stored of it with `VisitViewer`. */
    mode: 'record' | 'read'
    /** Where the visit's forms come from and are saved to: the fake DHIS2's tracker, or the lab's memory. */
    source: 'tracker' | 'memory'
    /** The canvas as wide as the lab allows, or as a phone. */
    width: 'desktop' | 'phone'
    /** `VisitFormOutline` in a column beside the visit. */
    outline: boolean
    /** Each form set off by a rule, or drawn as its own sheet: `VisitFormForms`'s `look`. */
    look: 'rules' | 'sheets'
    /** The outline lists every form's sections, or only the form in view's and those with problems: `VisitFormOutline`'s `sections`. */
    sections: 'all' | 'current'
    network: LabNetwork
}

/** One data element of a stage. */
export interface FieldSpec {
    name: string
    valueType: string
    compulsory?: boolean
    /** The option names, in order; each stored as its code. */
    options?: readonly string[]
    /** What the reopened visit's stored event holds. */
    saved?: string
}

export interface SectionSpec {
    /** Absent: the stage's one unnamed section (no programStageSections). */
    name?: string
    fields: readonly FieldSpec[]
}

/** The stage's program rules, naming fields by name. */
export interface StageRules {
    /** SHOWWARNING on a number field outside a bound. */
    warn?: { field: string; above?: number; below?: number; message: string }
    /** HIDEFIELD on `field` while the BOOLEAN field `when` is true. */
    hide?: { when: string; field: string }
}

/** One form a visit can hold: a stage of a programme, as authored in `labForms`. */
export interface FormSpec {
    programme: string
    stage: string
    sections: readonly SectionSpec[]
    rules?: StageRules
    repeatable?: boolean
    /** She already has an event of it at the clinic today: the visit reopens. */
    saved?: boolean
    /** She is in the programme (the default); else the form starts her care. */
    enrolled?: boolean
    /** The stored event is completed. */
    completed?: boolean
    /** A note on the stored event. */
    note?: string
}

export interface ExampleSpec {
    title: string
    /** The forms on the page when the lab opens, in page order. */
    forms: readonly FormSpec[]
    /** A stage with an event scheduled for her at the clinic today. */
    scheduled?: { programme: string; stage: string }
    /** The tracker import answers with an error report on the first form's second field. */
    refuse?: boolean
    /** The stages the add menu offers besides the forms; `OFFERED` by default. */
    offered?: readonly FormSpec[]
    /** A stage booked for her `days` after today, in the same sitting as the stored forms. */
    booked?: { programme: string; stage: string; days: number }
}

const OFFERED: readonly FormSpec[] = [
    CHECK_UP,
    LAB_RESULTS,
    ULTRASOUND,
    VACCINE,
    ASSESSMENT,
]

const CLINIC_FORMS = [CHECK_UP, VACCINE, LAB_RESULTS]

const CODES = new Map([
    ['Check-up', 'ANC contact (MCH-002)'],
    ['Lab results', 'ANC laboratory request (MCH-003L)'],
    ['Ultrasound', 'Ultrasound (MCH-001B)'],
    ['Vaccine', 'Vaccination record (EPI-01)'],
    ['Assessment', 'Nutrition assessment (NUT-01)'],
])
const CODED_OFFERED = OFFERED.map((form) => ({
    ...form,
    stage: CODES.get(form.stage) ?? form.stage,
}))

/** Every example the lab opens, by name. */
export const EXAMPLES = {
    small: { title: 'Small visit', forms: [VACCINE] },
    clinic: {
        title: 'Clinic visit',
        forms: CLINIC_FORMS,
        scheduled: { programme: 'Antenatal care', stage: 'Ultrasound' },
    },
    massive: {
        title: 'Massive visit',
        forms: [BOOKING, BIRTH_PLAN, CATCH_UP, GROWTH, FEEDING],
        offered: CODED_OFFERED,
    },
    reopened: {
        title: 'Reopened visit',
        forms: [
            { ...CHECK_UP, saved: true },
            { ...VACCINE, saved: true },
        ],
    },
    startsCare: {
        title: 'Starts care',
        forms: [{ ...ASSESSMENT, enrolled: false }],
    },
    refused: {
        title: 'DHIS2 refuses the save',
        forms: CLINIC_FORMS,
        refuse: true,
    },
    stored: {
        title: 'Stored visit',
        forms: [
            stored(CHECK_UP, {
                completed: true,
                note: 'Wants to deliver at the health centre. Husband to come to the next visit.',
            }),
            stored(LAB_RESULTS, {
                values: {
                    'Haemoglobin (g/dL)': '11.8',
                    'Blood group': 'O',
                    'Rhesus factor': 'POSITIVE',
                    'HIV test result': 'NEGATIVE',
                    'Syphilis test result': 'NON_REACTIVE',
                },
                completed: true,
            }),
            stored(VACCINE),
        ],
        booked: { programme: 'Antenatal care', stage: 'Check-up', days: 28 },
    },
    flagged: {
        title: 'Flagged visit',
        forms: [
            stored(CHECK_UP, {
                values: {
                    'Systolic blood pressure (mmHg)': '152',
                    'Diastolic blood pressure (mmHg)': '98',
                },
            }),
            stored(LAB_RESULTS, {
                values: {
                    'Haemoglobin (g/dL)': '9.4',
                    'HIV test result': 'NEGATIVE',
                },
            }),
        ],
    },
} satisfies Record<Example, ExampleSpec>

export const PERSON = 'labPerson01'
export const CLINIC = 'labClinic01'
/** Her name and the clinic's, as the canvas header shows them. */
export const PERSON_NAME = 'Amina Diallo'
/** Who the lab's server says stored, completed and wrote notes on her events. */
export const LAB_USER = { username: 'fkamara', displayName: 'Fatmata Kamara' }
export const CLINIC_NAME = 'Kaliyo Health Centre'
export const PERSON_TYPE = 'labTypePrsn'

const uid = (tag: string, ...indexes: number[]) =>
    tag +
    indexes
        .map((index, at) =>
            String(index).padStart(
                at < indexes.length - 1
                    ? 3
                    : 11 - tag.length - 3 * (indexes.length - 1),
                '0'
            )
        )
        .join('')

const codeOf = (name: string) =>
    name
        .replaceAll('+', ' plus ')
        .toUpperCase()
        .replace(/[^A-Z0-9]+/g, '_')
        .replace(/^_|_$/g, '')

interface LabField {
    id: string
    name: string
    valueType: string
    compulsory: boolean
    optionSet?: {
        id: string
        options: ReadonlyArray<{ code: string; displayName: string }>
    }
    /** What the reopened visit's stored event holds. */
    saved?: string
}

interface LabStage {
    id: string
    name: string
    programId: string
    spec: FormSpec
    fields: readonly LabField[]
    sections: ReadonlyArray<{ id: string; name: string; fieldIds: string[] }>
    /** DHIS2's `programRules` for the stage. */
    rules: readonly object[]
    /** DHIS2's `programRuleVariables` the rules read. */
    variables: readonly object[]
}

export interface LabProgram {
    id: string
    name: string
    /** Her enrolment in it; absent when the visit starts her care. */
    enrollmentId?: string
    stages: LabStage[]
}

/** An event as the server holds it. */
export interface LabEvent {
    event: string
    program: string
    programStage: string
    status: string
    orgUnit: string
    enrollment?: string
    trackedEntity?: string
    occurredAt?: string
    scheduledAt?: string
    createdAt?: string
    completedBy?: string
    notes?: Array<{
        note: string
        value: string
        storedAt: string
        storedBy: string
        createdBy: { username: string; displayName: string }
    }>
    dataValues: Array<{ dataElement: string; value: string }>
}

/** An enrolment as the server holds it. */
export interface LabEnrollment {
    enrollment: string
    program: string
    orgUnit: string
    status: string
    enrolledAt: string
    occurredAt?: string
    attributes: Array<{ attribute: string; value: string }>
}

export interface LabVisit {
    /** The day the visit's records were made on, `YYYY-MM-DD`. */
    today: string
    programs: readonly LabProgram[]
    stages: ReadonlyMap<string, LabStage>
    /** The forms on the page when the lab opens, by stage id, in page order. */
    placed: readonly string[]
    /** The new forms the canvas adds when it opens, by stage id, in page order. */
    added: readonly string[]
    /** The first form on the page, whose second field a refused save names. */
    first: LabStage
    events: readonly LabEvent[]
    enrollments: readonly LabEnrollment[]
    refuse: boolean
}

interface RuleAction {
    programRuleActionType: 'HIDEFIELD' | 'SHOWWARNING'
    dataElement: { id: string }
    content?: string
    displayContent?: string
}

const rulesOf = (
    stageAt: number,
    stageId: string,
    fields: readonly LabField[],
    spec: StageRules = {}
) => {
    const named = (name: string) => {
        const field = fields.find((each) => each.name === name)
        if (field === undefined) {
            throw new Error(`No field ${name} in stage ${stageId}`)
        }
        return field
    }
    const rule = (
        at: number,
        name: string,
        condition: string,
        action: RuleAction
    ) => ({
        id: uid('labR', stageAt, at),
        name,
        displayName: name,
        condition,
        programStage: { id: stageId },
        programRuleActions: [{ id: uid('labA', stageAt, at), ...action }],
    })
    const variable = (field: LabField) => ({
        id: uid('labV', stageAt, fields.indexOf(field) + 1),
        name: field.id,
        programRuleVariableSourceType: 'DATAELEMENT_CURRENT_EVENT',
        valueType: field.valueType,
        dataElement: {
            id: field.id,
            displayName: field.name,
            valueType: field.valueType,
        },
    })
    const rules = []
    const read: LabField[] = []
    if (spec.warn) {
        const { above, below, message } = spec.warn
        const field = named(spec.warn.field)
        const bounds = [
            above === undefined ? [] : [`#{${field.id}} > ${above}`],
            below === undefined ? [] : [`#{${field.id}} < ${below}`],
        ].flat()
        const condition = `d2:hasValue('${field.id}') && (${bounds.join(' || ')})`
        rules.push(
            rule(1, `Check ${field.name}`, condition, {
                programRuleActionType: 'SHOWWARNING',
                content: message,
                displayContent: message,
                dataElement: { id: field.id },
            })
        )
        read.push(field)
    }
    if (spec.hide) {
        const when = named(spec.hide.when)
        const hidden = named(spec.hide.field)
        rules.push(
            rule(2, `Hide ${hidden.name}`, `#{${when.id}} == true`, {
                programRuleActionType: 'HIDEFIELD',
                dataElement: { id: hidden.id },
            })
        )
        read.push(when)
    }
    return { rules, variables: read.map(variable) }
}

const stageOf = (stageAt: number, programId: string, spec: FormSpec) => {
    const id = uid('labStg', stageAt)
    let fieldAt = 0
    const sections = spec.sections.map((section) => ({
        name: section.name,
        fields: section.fields.map(
            ({ name, valueType, compulsory, options, saved }) => {
                fieldAt++
                return {
                    id: uid('labD', stageAt, fieldAt),
                    name,
                    valueType,
                    compulsory: compulsory === true,
                    ...(options && {
                        optionSet: {
                            id: uid('labO', stageAt, fieldAt),
                            options: options.map((option) => ({
                                code: codeOf(option),
                                displayName: option,
                            })),
                        },
                    }),
                    ...(saved !== undefined && { saved }),
                } satisfies LabField
            }
        ),
    }))
    const fields = sections.flatMap((section) => section.fields)
    return {
        id,
        name: spec.stage,
        programId,
        spec,
        fields,
        sections: sections.flatMap((section, at) =>
            section.name === undefined
                ? []
                : [
                      {
                          id: uid('labS', stageAt, at + 1),
                          name: section.name,
                          fieldIds: section.fields.map((field) => field.id),
                      },
                  ]
        ),
        ...rulesOf(stageAt, id, fields, spec.rules),
    } satisfies LabStage
}

/** An example's programmes, stages and her records, made from its form specs and the stages the clinic offers. */
export const labVisit = (example: Example, today = todayIso()) => {
    const spec: ExampleSpec = EXAMPLES[example]
    const key = ({ programme, stage }: { programme: string; stage: string }) =>
        `${programme}/${stage}`
    const specs = [
        ...new Map(
            [...spec.forms, ...(spec.offered ?? OFFERED)]
                .reverse()
                .map((each) => [key(each), each])
        ).values(),
    ].reverse()
    const names = [...new Set(specs.map(({ programme }) => programme))]
    const enrolledAt = `${Number(today.slice(0, 4)) - 1}-01-15T00:00:00.000`
    let stageAt = 0
    const programs = names.map((name, at) => {
        const id = uid('labPrg', at + 1)
        const own = specs.filter(({ programme }) => programme === name)
        const enrolled = own.every(({ enrolled }) => enrolled !== false)
        return {
            id,
            name,
            ...(enrolled && { enrollmentId: uid('labEnr', at + 1) }),
            stages: own.map((each) => stageOf(++stageAt, id, each)),
        } satisfies LabProgram
    })
    const byKey = new Map(
        programs.flatMap((program) =>
            program.stages.map(
                (stage) =>
                    [
                        key({ programme: program.name, stage: stage.name }),
                        { program, stage },
                    ] as const
            )
        )
    )
    const placed = spec.forms.flatMap((form) => {
        const found = byKey.get(key(form))
        return found ? [found] : []
    })
    const first = placed[0]?.stage
    if (first === undefined) {
        throw new Error(`The ${example} example has no forms`)
    }
    const saved = placed.flatMap(({ program, stage }, at) => {
        const { saved: isSaved, completed, note } = stage.spec
        if (!isSaved) return []
        const event = uid('labEvt', at + 1)
        return [
            {
                event,
                program: program.id,
                programStage: stage.id,
                status: completed ? 'COMPLETED' : 'ACTIVE',
                orgUnit: CLINIC,
                enrollment: program.enrollmentId,
                trackedEntity: PERSON,
                occurredAt: `${today}T09:30:00.000`,
                createdAt: `${today}T09:40:00.000`,
                ...(completed && { completedBy: LAB_USER.username }),
                ...(note !== undefined && {
                    notes: [
                        {
                            note: uid('labNte', at + 1),
                            value: note,
                            storedAt: `${today}T09:50:00.000`,
                            storedBy: LAB_USER.username,
                            createdBy: LAB_USER,
                        },
                    ],
                }),
                dataValues: stage.fields.flatMap(({ id, saved }) =>
                    saved === undefined
                        ? []
                        : [{ dataElement: id, value: saved }]
                ),
            } satisfies LabEvent,
        ]
    })
    const nextVisit = spec.booked && byKey.get(key(spec.booked))
    const bookings: LabEvent[] =
        spec.booked && nextVisit
            ? [
                  {
                      event: 'labBooked01',
                      program: nextVisit.program.id,
                      programStage: nextVisit.stage.id,
                      status: 'SCHEDULE',
                      orgUnit: CLINIC,
                      enrollment: nextVisit.program.enrollmentId,
                      trackedEntity: PERSON,
                      scheduledAt: `${addDaysIso(today, spec.booked.days)}T00:00:00.000`,
                      createdAt: `${today}T09:55:00.000`,
                      dataValues: [],
                  },
              ]
            : []
    const booked = spec.scheduled && byKey.get(key(spec.scheduled))
    const scheduled: LabEvent[] = booked
        ? [
              {
                  event: 'labSched001',
                  program: booked.program.id,
                  programStage: booked.stage.id,
                  status: 'SCHEDULE',
                  orgUnit: CLINIC,
                  enrollment: booked.program.enrollmentId,
                  trackedEntity: PERSON,
                  scheduledAt: `${today}T00:00:00.000`,
                  dataValues: [],
              },
          ]
        : []
    const visit: LabVisit = {
        today,
        programs,
        stages: new Map(
            programs.flatMap(({ stages }) =>
                stages.map((stage) => [stage.id, stage] as const)
            )
        ),
        placed: placed.map(({ stage }) => stage.id),
        added: placed
            .filter(({ stage }) => !stage.spec.saved)
            .map(({ stage }) => stage.id),
        first,
        events: [...saved, ...scheduled, ...bookings],
        enrollments: programs.flatMap(({ id, enrollmentId }) =>
            enrollmentId === undefined
                ? []
                : [
                      {
                          enrollment: enrollmentId,
                          program: id,
                          orgUnit: CLINIC,
                          status: 'ACTIVE',
                          enrolledAt,
                          occurredAt: enrolledAt,
                          attributes: [],
                      },
                  ]
        ),
        refuse: spec.refuse === true,
    }
    return visit
}
