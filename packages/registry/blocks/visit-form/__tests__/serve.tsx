import { CustomDataProvider } from '@dhis2/app-runtime'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { useState } from 'react'
import type { ReactNode } from 'react'
import { page, userEvent } from 'vitest/browser'
import { render } from 'vitest-browser-react'
import { z } from 'zod'
import type { ImportReport } from '@/components/event-form'
import { VisitForm } from '../ui/VisitForm'
import type { VisitFormProps } from '../ui/VisitForm'

type Json = z.infer<ReturnType<typeof z.json>>

/** An event as DHIS2 answers it. */
type HeldEvent = { event: string } & Record<string, Json>

export const PERSON = 'person00001'
export const CLINIC = 'clinic00001'
export const TODAY = '2026-11-16'
/** Child health: she is in care, with a repeatable Child visit and a Follow-up scheduled for her. */
export const CHILD = 'progChild01'
export const CHILD_VISIT = 'stgChildV01'
export const FOLLOW_UP = 'stgFollow01'
export const CHILD_ENROLMENT = 'enrolChild1'
export const SCHEDULED = 'evSchedul01'
/**
 * Malaria care: not her care yet; it shows an incident date, needs a phone and a sex she has not given, and schedules a
 * review on enrolment.
 */
export const MALARIA = 'progMalari1'
export const MALARIA_TEST = 'stgMalaria1'
export const MALARIA_REVIEW = 'stgMalRev01'
export const PHONE = 'attrPhone01'
export const SEX = 'attrSex0001'
/** Nutrition: not her care yet; nothing more to ask. */
export const NUTRITION = 'progNutrit1'
export const NUTRITION_CHECK = 'stgNutrit01'
/** Herd health: a programme at the clinic for another tracked entity type, so never hers. */
export const HERD = 'progHerd001'
/** Every stage has the same two fields: a weight it needs, and a note. */
export const WEIGHT = 'deWeight001'
export const NOTE = 'deNote00001'
/** Follow-up's second section, Remarks, holding the note. */
export const REMARKS = 'secRemarks1'

const access = { data: { write: true } }

// DHIS2 leaves out a boolean that is false, as the note's compulsory.
const STAGE_ELEMENTS: Json[] = [
    {
        compulsory: true,
        dataElement: {
            id: WEIGHT,
            displayFormName: 'Weight (kg)',
            valueType: 'NUMBER',
        },
    },
    {
        dataElement: { id: NOTE, displayFormName: 'Note', valueType: 'TEXT' },
    },
]

const stage = (
    id: string,
    displayName: string,
    over: Record<string, Json> = {}
) => ({
    id,
    displayName,
    name: displayName,
    sortOrder: 1,
    minDaysFromStart: 0,
    access,
    programStageDataElements: STAGE_ELEMENTS,
    programStageSections: [],
    ...over,
})

const program = (
    id: string,
    displayName: string,
    programStages: Json[],
    over: Record<string, Json> = {}
) => ({
    id,
    displayName,
    name: displayName,
    trackedEntityType: { id: 'typePerson1' },
    access,
    programStages,
    programTrackedEntityAttributes: [],
    ...over,
})

const MEASUREMENTS_SECTION = {
    id: 'secMeasure1',
    displayName: 'Measurements',
    dataElements: [{ id: WEIGHT }],
}
const REMARKS_SECTION = {
    id: REMARKS,
    displayName: 'Remarks',
    dataElements: [{ id: NOTE }],
}
// No fields: never drawn, and hidden by no rule.
const REFERRAL_SECTION = {
    id: 'secReferra1',
    displayName: 'Referral',
    dataElements: [],
}

const childHealth = (followUpSections: Json[]) =>
    program(CHILD, 'Child health', [
        stage(CHILD_VISIT, 'Child visit', { repeatable: true }),
        stage(FOLLOW_UP, 'Follow-up', {
            sortOrder: 2,
            programStageSections: followUpSections,
        }),
    ])

export const PROGRAMS = [
    childHealth([MEASUREMENTS_SECTION, REMARKS_SECTION, REFERRAL_SECTION]),
    program(
        MALARIA,
        'Malaria care',
        [
            stage(MALARIA_TEST, 'Malaria test'),
            stage(MALARIA_REVIEW, 'Malaria review', {
                sortOrder: 2,
                autoGenerateEvent: true,
                minDaysFromStart: 7,
            }),
        ],
        {
            displayIncidentDate: true,
            programTrackedEntityAttributes: [
                {
                    mandatory: true,
                    trackedEntityAttribute: {
                        id: PHONE,
                        displayName: 'Phone',
                        valueType: 'TEXT',
                    },
                },
                {
                    mandatory: true,
                    trackedEntityAttribute: {
                        id: SEX,
                        displayName: 'Sex',
                        valueType: 'TEXT',
                        optionSet: {
                            id: 'osSex000001',
                            options: [
                                { code: 'F', displayName: 'Female' },
                                { code: 'M', displayName: 'Male' },
                            ],
                        },
                    },
                },
            ],
        }
    ),
    program(NUTRITION, 'Nutrition', [
        stage(NUTRITION_CHECK, 'Nutrition check', { autoGenerateEvent: true }),
    ]),
    program(HERD, 'Herd health', [stage('stgHerd0001', 'Herd check')], {
        trackedEntityType: { id: 'typeAnimal1' },
    }),
]

export const PERSON_RECORD = {
    trackedEntity: PERSON,
    trackedEntityType: 'typePerson1',
    attributes: [],
    enrollments: [
        {
            enrollment: CHILD_ENROLMENT,
            program: CHILD,
            status: 'ACTIVE',
            enrolledAt: '2026-01-10T00:00:00.000',
        },
    ],
}

export const scheduledFollowUp = {
    event: SCHEDULED,
    status: 'SCHEDULE',
    program: CHILD,
    programStage: FOLLOW_UP,
    enrollment: CHILD_ENROLMENT,
    orgUnit: CLINIC,
    scheduledAt: '2026-11-20T00:00:00.000',
    dataValues: [],
}

/** A Child visit she had here today, already in DHIS2. */
export const savedChildVisit = {
    event: 'evSavedVis1',
    status: 'ACTIVE',
    program: CHILD,
    programStage: CHILD_VISIT,
    enrollment: CHILD_ENROLMENT,
    orgUnit: CLINIC,
    occurredAt: `${TODAY}T09:30:00.000`,
    dataValues: [{ dataElement: WEIGHT, value: '12' }],
}

/** A weight over 100 kg asks before completing, in every programme. */
const RULES = {
    programRules: [
        {
            id: 'ruleWeight1',
            name: 'Weight check',
            displayName: 'Weight check',
            condition: '#{weight} > 100',
            programRuleActions: [
                {
                    id: 'actnWeight1',
                    programRuleActionType: 'WARNINGONCOMPLETE',
                    content: 'Check the weight',
                    displayContent: 'Check the weight',
                    dataElement: { id: WEIGHT },
                },
            ],
        },
    ],
}
/** With `sectionRules`: Remarks hidden until a weight is given, and a weight over 100 flagged. */
const SECTION_RULES = [
    {
        id: 'ruleRemark1',
        name: 'Remarks after weighing',
        displayName: 'Remarks after weighing',
        condition: '!d2:hasValue(#{weight})',
        programRuleActions: [
            {
                id: 'actnRemark1',
                programRuleActionType: 'HIDESECTION',
                programStageSection: { id: REMARKS },
            },
        ],
    },
    {
        id: 'ruleHeavy01',
        name: 'Heavy',
        displayName: 'Heavy',
        condition: '#{weight} > 100',
        programRuleActions: [
            {
                id: 'actnHeavy01',
                programRuleActionType: 'SHOWWARNING',
                content: 'Heavy for her age',
                displayContent: 'Heavy for her age',
                dataElement: { id: WEIGHT },
            },
        ],
    },
]
/** With `remarksFirstHidden`: Remarks always hidden. A required field is never hidden, so Measurements cannot be. */
const HIDE_REMARKS = {
    id: 'ruleNoRema1',
    name: 'No remarks',
    displayName: 'No remarks',
    condition: 'true',
    programRuleActions: [
        {
            id: 'actnNoRema1',
            programRuleActionType: 'HIDESECTION',
            programStageSection: { id: REMARKS },
        },
    ],
}

/** The programmes with Follow-up's Remarks moved first. */
const remarksFirst = () =>
    PROGRAMS.map((each) =>
        each.id === CHILD
            ? childHealth([
                  REMARKS_SECTION,
                  MEASUREMENTS_SECTION,
                  REFERRAL_SECTION,
              ])
            : each
    )
const VARIABLES = {
    programRuleVariables: [
        {
            id: 'varWeight01',
            name: 'weight',
            programRuleVariableSourceType: 'DATAELEMENT_CURRENT_EVENT',
            dataElement: { id: WEIGHT, valueType: 'NUMBER' },
        },
    ],
}

interface Served {
    /** Her events, by programme id. */
    events?: Record<string, HeldEvent[]>
    /** What the next imports are refused with, one each, made from the import's body; `undefined` takes the import. */
    refuse?: Array<(body: Json | undefined) => ImportReport | undefined>
    /** Whether her record answers only once `release` is called. */
    hold?: boolean
    /** Whether each import answers only once `releaseImport` is called. */
    holdImports?: boolean
    /** Whether the program rules fail to load. */
    rulesFail?: boolean
    /** Programmes whose events cannot be read. */
    unreadable?: string[]
    /** Another programme she is enrolled in. */
    alsoEnrolledIn?: string
    /** Whether the `SECTION_RULES` apply too. */
    sectionRules?: boolean
    /** Whether Follow-up's Remarks comes first, and `HIDE_REMARKS` applies too. */
    remarksFirstHidden?: boolean
    /** Replaces her enrolments. */
    enrollments?: Json[]
}

const bodySchema = z.object({
    enrollments: z
        .array(
            z.object({
                enrollment: z.string(),
                program: z.string(),
                enrolledAt: z.string(),
                occurredAt: z.string(),
                status: z.string().optional(),
                completedAt: z.string().optional(),
                orgUnit: z.string().optional(),
                attributes: z
                    .array(
                        z.object({ attribute: z.string(), value: z.string() })
                    )
                    .optional(),
            })
        )
        .optional(),
    events: z.array(
        z.object({
            event: z.string(),
            programStage: z.string(),
            status: z.string(),
            orgUnit: z.string().optional(),
            enrollment: z.string().optional(),
            occurredAt: z.string().optional(),
            scheduledAt: z.string().optional(),
            dataValues: z.array(
                z.object({ dataElement: z.string(), value: z.string() })
            ),
        })
    ),
})

/** An import's body, as the tests read it. */
export const bodyOf = (data: Json | undefined) => bodySchema.parse(data)

interface Request {
    resource: string
    id?: string
    params?: Record<string, Json | undefined>
    data?: Json
}

/** The visit's server through the app-runtime, with every request recorded. */
export const serve = ({
    events = { [CHILD]: [scheduledFollowUp] },
    refuse = [],
    hold = false,
    holdImports = false,
    rulesFail = false,
    unreadable = [],
    alsoEnrolledIn,
    sectionRules = false,
    remarksFirstHidden = false,
    enrollments,
}: Served = {}) => {
    const requests: Request[] = []
    let release = () => {}
    const holding = hold
        ? new Promise<void>((resolve) => {
              release = resolve
          })
        : Promise.resolve()
    let releaseImport = () => {}
    const importHeld = () =>
        holdImports
            ? new Promise<void>((resolve) => {
                  releaseImport = resolve
              })
            : Promise.resolve()
    const refusals = [...refuse]
    let recordFails = false
    const unreadableNow = new Set(unreadable)
    const all = Object.values(events).flat()
    const answer =
        (body: (request: Request) => Json | undefined, held = false) =>
        async (_type: string, request: Request) => {
            if (held) {
                await holding
            }
            requests.push({
                resource: request.resource,
                id: request.id,
                params: request.params,
                data: request.data,
            })
            // As it arrives over the wire: plain JSON, no `undefined` members.
            return z
                .json()
                .parse(JSON.parse(JSON.stringify(body(request) ?? null)))
        }
    const importAnswer = answer((request) => {
        const refused = refusals.shift()?.(request.data)
        if (refused !== undefined) {
            throw Object.assign(new Error('Conflict'), { details: refused })
        }
        return { status: 'OK', validationReport: { errorReports: [] } }
    })
    const data = {
        'system/info': answer(() => ({
            calendar: 'iso8601',
            dateFormat: 'yyyy-MM-dd',
        })),
        // Without an id the clinic's programmes; with one, a programme's forms and its rules' names.
        programs: answer((request) => {
            const programs = remarksFirstHidden ? remarksFirst() : PROGRAMS
            return request.id === undefined
                ? { programs }
                : programs.find(({ id }) => id === request.id)
        }),
        'tracker/trackedEntities': answer(() => {
            if (recordFails) {
                throw new Error('Offline')
            }
            const held = enrollments ?? PERSON_RECORD.enrollments
            return alsoEnrolledIn === undefined
                ? { ...PERSON_RECORD, enrollments: held }
                : {
                      ...PERSON_RECORD,
                      enrollments: [
                          ...held,
                          {
                              enrollment: 'enrolAway01',
                              program: alsoEnrolledIn,
                              status: 'ACTIVE',
                              enrolledAt: '2026-01-10T00:00:00.000',
                          },
                      ],
                  }
        }, true),
        'tracker/events': answer((request) => {
            const program = String(request.params?.program)
            if (request.id === undefined && unreadableNow.has(program)) {
                throw new Error('Forbidden')
            }
            return request.id === undefined
                ? { events: events[program] ?? [] }
                : all.find(({ event }) => event === request.id)
        }),
        'tracker/enrollments': answer(() => ({
            enrollment: CHILD_ENROLMENT,
            status: 'ACTIVE',
            enrolledAt: '2026-01-10T00:00:00.000',
            occurredAt: '2026-01-10T00:00:00.000',
            orgUnit: CLINIC,
            attributes: [],
            events: [],
        })),
        programRules: answer(() => {
            if (rulesFail) {
                throw new Error('Offline')
            }
            return {
                programRules: [
                    ...RULES.programRules,
                    ...(sectionRules ? SECTION_RULES : []),
                    ...(remarksFirstHidden ? [HIDE_REMARKS] : []),
                ],
            }
        }),
        programRuleVariables: answer(() => VARIABLES),
        constants: answer(() => ({ constants: [] })),
        me: answer(() => ({ userRoles: [], userGroups: [] })),
        organisationUnits: answer(() => ({ path: `/${CLINIC}` })),
        tracker: async (type: string, request: Request) => {
            await importHeld()
            return importAnswer(type, request)
        },
    }
    const queryClient = new QueryClient({
        defaultOptions: { queries: { retry: false } },
    })
    const wrapper = ({ children }: { children: ReactNode }) => (
        <CustomDataProvider data={data}>
            <QueryClientProvider client={queryClient}>
                {children}
            </QueryClientProvider>
        </CustomDataProvider>
    )
    /** The imports sent, in order. */
    const imports = () =>
        requests.filter(({ resource }) => resource === 'tracker')
    /** The bodies of the imports sent, in order. */
    const bodies = () => imports().map(({ data }) => bodyOf(data))
    /** From now on her record cannot be read. */
    const failRecord = () => {
        recordFails = true
    }
    /** From now on her events in `program` cannot be read. */
    const failEvents = (program: string) => {
        unreadableNow.add(program)
    }
    /** From now on her events in `program` are `list`. */
    const setEvents = (program: string, list: HeldEvent[]) => {
        events[program] = list
    }
    return {
        wrapper,
        queryClient,
        requests,
        imports,
        bodies,
        release,
        /** Lets the import being held answer. */
        releaseImport: () => releaseImport(),
        failRecord,
        failEvents,
        setEvents,
    }
}

/** A host that owns the date, as an app's route would. */
const Host = (props: Partial<VisitFormProps>) => {
    const [date, setDate] = useState(props.date ?? TODAY)
    return (
        <VisitForm
            trackedEntityId={PERSON}
            orgUnitId={CLINIC}
            {...props}
            date={date}
            onDateChange={setDate}
        />
    )
}

export const renderVisit = async (
    served: Served = {},
    props: Partial<VisitFormProps> = {}
) => {
    const server = serve(served)
    await render(<Host {...props} />, { wrapper: server.wrapper })
    return server
}

/** Waits for the visit to load. */
export const loaded = async () => {
    await expect
        .element(page.getByRole('textbox', { name: 'Visit date' }), {
            timeout: 10_000,
        })
        .toBeVisible()
}

/** Adds the form named `name` from the add menu, opening it if it is closed. */
export const addForm = async (name: RegExp) => {
    const toggle = page.getByRole('button', { name: 'Add a form' })
    if (toggle.element().getAttribute('aria-expanded') !== 'true') {
        await userEvent.click(toggle)
    }
    await userEvent.click(addable(name))
}

/** A form in the add menu, apart from the row of a form already in the visit. */
export const addable = (name: RegExp) =>
    page.getByRole('listitem').getByRole('button', { name })

/** The form whose heading is `heading`, as a region. */
export const formOf = (heading: string) =>
    page.getByRole('region', { name: heading })

/** Waits until the form under `heading` can be typed in. */
export const editable = async (heading: string) => {
    await expect
        .element(
            formOf(heading).getByRole('textbox', { name: 'Weight (kg)' }),
            {
                timeout: 10_000,
            }
        )
        .not.toHaveAttribute('readonly')
}
