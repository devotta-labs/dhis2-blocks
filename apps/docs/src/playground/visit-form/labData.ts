import { todayIso } from '@/components/dhis2-value-types'
import type { LabNetwork } from '../network'
import {
    ASSESSMENT,
    CHECK_UP,
    LAB_RESULTS,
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
import type { MemoryForm } from './memoryVisitSource'

export type Example =
    | 'small'
    | 'clinic'
    | 'massive'
    | 'reopened'
    | 'startsCare'
    | 'refused'

export interface LabSettings {
    example: Example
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
}

/** The stages the clinic offers in every example, so the add menu always has something. */
const OFFERED: readonly FormSpec[] = [
    CHECK_UP,
    LAB_RESULTS,
    ULTRASOUND,
    VACCINE,
    ASSESSMENT,
]

const CLINIC_FORMS = [CHECK_UP, VACCINE, LAB_RESULTS]

/** The offered stages named as their paper forms are, with the code. */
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
} satisfies Record<Example, ExampleSpec>

export const PERSON = 'labPerson01'
export const CLINIC = 'labClinic01'
/** Her name and the clinic's, as the canvas header shows them. */
export const PERSON_NAME = 'Amina Diallo'
export const CLINIC_NAME = 'Kaliyo Health Centre'
export const PERSON_TYPE = 'labTypePrsn'
/** The mandatory attribute she has no value for, asked when a form starts her care. */
const PHONE = 'labAttPhone'

/** An 11-character DHIS2-style uid: a tag, then indexes, zero-padded, three digits each but the last, which fills the rest. */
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

/** An option's code: its name in upper snake case, `+` read as PLUS. */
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

/** One action of a rule, as DHIS2 answers it. */
interface RuleAction {
    programRuleActionType: 'HIDEFIELD' | 'SHOWWARNING'
    dataElement: { id: string }
    content?: string
    displayContent?: string
}

/** The stage's rules and the variables they read, from its spec's warning and hiding. */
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
        // An empty number reads as zero, so the rule asks for a value first.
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

const stageOf = (
    stageAt: number,
    programId: string,
    spec: FormSpec
): LabStage => {
    const id = uid('labStg', stageAt)
    let fieldAt = 0
    const sections = spec.sections.map((section) => ({
        name: section.name,
        fields: section.fields.map(
            ({ name, valueType, compulsory, options, saved }): LabField => {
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
                }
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
    }
}

/** An example's programmes, stages and her records, made from its form specs and the stages the clinic offers. */
export const labVisit = (example: Example, today = todayIso()): LabVisit => {
    const spec: ExampleSpec = EXAMPLES[example]
    const key = ({ programme, stage }: { programme: string; stage: string }) =>
        `${programme}/${stage}`
    // A form on the page wins over the offered stage of the same name.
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
    const programs = names.map((name, at): LabProgram => {
        const id = uid('labPrg', at + 1)
        const own = specs.filter(({ programme }) => programme === name)
        const enrolled = own.every(({ enrolled }) => enrolled !== false)
        return {
            id,
            name,
            ...(enrolled && { enrollmentId: uid('labEnr', at + 1) }),
            stages: own.map((each) => stageOf(++stageAt, id, each)),
        }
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
    const saved = placed.flatMap(({ program, stage }, at): LabEvent[] =>
        stage.spec.saved
            ? [
                  {
                      event: uid('labEvt', at + 1),
                      program: program.id,
                      programStage: stage.id,
                      status: 'ACTIVE',
                      orgUnit: CLINIC,
                      enrollment: program.enrollmentId,
                      trackedEntity: PERSON,
                      occurredAt: `${today}T09:30:00.000`,
                      dataValues: stage.fields.flatMap(({ id, saved }) =>
                          saved === undefined
                              ? []
                              : [{ dataElement: id, value: saved }]
                      ),
                  },
              ]
            : []
    )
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
    return {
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
        events: [...saved, ...scheduled],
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
}

const access = { data: { write: true } }

/** A programme as DHIS2 answers it, with what the visit and its event forms read. */
export const programJson = ({
    id,
    name,
    enrollmentId,
    stages,
}: LabProgram) => ({
    id,
    name,
    displayName: name,
    programType: 'WITH_REGISTRATION',
    trackedEntityType: { id: PERSON_TYPE },
    access,
    // Starting her care asks for the incident date and the phone she has not given.
    ...(enrollmentId === undefined && { displayIncidentDate: true }),
    programTrackedEntityAttributes:
        enrollmentId === undefined
            ? [
                  {
                      mandatory: true,
                      trackedEntityAttribute: {
                          id: PHONE,
                          displayName: 'Phone number',
                          valueType: 'PHONE_NUMBER',
                      },
                  },
              ]
            : [],
    programStages: stages.map((stage, at) => ({
        id: stage.id,
        name: stage.name,
        displayName: stage.name,
        sortOrder: at + 1,
        minDaysFromStart: 0,
        ...(stage.spec.repeatable && { repeatable: true }),
        access,
        programStageDataElements: stage.fields.map((field) => ({
            // DHIS2 leaves out a boolean that is false.
            ...(field.compulsory && { compulsory: true }),
            dataElement: {
                id: field.id,
                displayFormName: field.name,
                valueType: field.valueType,
                ...(field.optionSet && { optionSet: field.optionSet }),
            },
        })),
        programStageSections: stage.sections.map((section) => ({
            id: section.id,
            displayName: section.name,
            dataElements: section.fieldIds.map((fieldId) => ({ id: fieldId })),
        })),
    })),
})

/** The lab's visit as the memory source holds it: the forms on the page, and every stage the clinic offers. */
export const memoryForms = (visit: LabVisit) => {
    const programs = new Map(
        visit.programs.map((program) => [program.id, program])
    )
    const formOf = (programStageId: string): MemoryForm | undefined => {
        const stage = visit.stages.get(programStageId)
        const program = stage && programs.get(stage.programId)
        if (stage === undefined || program === undefined) return undefined
        return {
            title: stage.name,
            context: program.name,
            programId: program.id,
            programStageId: stage.id,
            repeatable: stage.spec.repeatable === true,
            saved: false,
            ...(program.enrollmentId !== undefined && {
                enrollmentId: program.enrollmentId,
            }),
        }
    }
    const forms = visit.placed.flatMap((programStageId) => {
        const form = formOf(programStageId)
        if (form === undefined) return []
        // Today's stored event of the stage, if she has one.
        const stored = visit.events.find(
            (event) =>
                event.programStage === programStageId &&
                event.status !== 'SCHEDULE'
        )
        return [
            stored === undefined
                ? form
                : { ...form, eventId: stored.event, saved: true },
        ]
    })
    const offered = [...visit.stages.keys()].flatMap((programStageId) => {
        const form = formOf(programStageId)
        return form === undefined ? [] : [form]
    })
    return { forms, offered }
}
