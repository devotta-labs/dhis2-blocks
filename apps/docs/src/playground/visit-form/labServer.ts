import { z } from 'zod'
import { httpError } from '../network'
import {
    CLINIC,
    CLINIC_NAME,
    PERSON,
    LAB_USER,
    PERSON_TYPE,
    type LabEnrollment,
    type LabEvent,
    type LabProgram,
    type LabVisit,
} from './labData'

const PHONE = 'labAttPhone'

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

/** One request as the visit and its forms send it through app-runtime. */
export interface LabRequest {
    resource: string
    id?: string
    params?: {
        filter?: string | string[]
        fields?: string
        program?: string
        enrollments?: string
    }
    data?: unknown
}

type RequestType = 'read' | 'create' | 'update' | 'replace' | 'delete'

/**
 * Every resource the visit asks for: the clinic's programmes, her record and events, the server's settings and the
 * import; and what each form asks for: its stage, its stored event, the rules, her enrolment and the clinic.
 */
export const RESOURCES = [
    'programs',
    'system/info',
    'tracker/trackedEntities',
    'tracker/events',
    'tracker/enrollments',
    'tracker',
    'programRules',
    'programRuleVariables',
    'constants',
    'me',
    'organisationUnits',
]

/** Her record and the import: with Fails or Hangs the visit fails to open or its saves fail or never answer. */
export const RECORDS = ['tracker/trackedEntities', 'tracker']

/** What the server holds for one run: her events and enrolments, by id. */
export interface LabRecords {
    events: Map<string, LabEvent>
    enrollments: Map<string, LabEnrollment>
}

/** The records an example's server holds, fresh for each run, so what one run saves is gone in the next. */
export const labRecords = (visit: LabVisit) =>
    ({
        events: new Map(visit.events.map((event) => [event.event, event])),
        enrollments: new Map(
            visit.enrollments.map((enrollment) => [
                enrollment.enrollment,
                enrollment,
            ])
        ),
    }) satisfies LabRecords

const payloadSchema = z.object({
    enrollments: z
        .array(
            z.looseObject({
                enrollment: z.string(),
                program: z.string(),
                orgUnit: z.string(),
                status: z.string(),
                enrolledAt: z.string(),
                attributes: z
                    .array(
                        z.object({ attribute: z.string(), value: z.string() })
                    )
                    .default([]),
            })
        )
        .default([]),
    events: z.array(
        z.looseObject({
            event: z.string(),
            program: z.string(),
            programStage: z.string(),
            status: z.string(),
            orgUnit: z.string(),
            dataValues: z
                .array(
                    z.object({
                        dataElement: z.string(),
                        value: z.string().nullable(),
                    })
                )
                .default([]),
        })
    ),
})

type Payload = z.infer<typeof payloadSchema>

const refused = (
    errorReports: ReadonlyArray<{
        errorCode: string
        message: string
        trackerType: string
        uid: string
        args: string[]
    }>
) =>
    Object.assign(new Error('Conflict'), {
        details: {
            status: 'ERROR',
            validationReport: { errorReports, warningReports: [] },
            stats: { created: 0, updated: 0, deleted: 0, ignored: 1, total: 1 },
        },
    })

const refusal = (visit: LabVisit, payload: Payload) => {
    const sent =
        payload.events.find(
            ({ programStage }) => programStage === visit.first.id
        ) ?? payload.events[0]
    const stage = visit.stages.get(sent?.programStage ?? '') ?? visit.first
    const field = stage.fields[1] ?? stage.fields[0]
    const reason = 'Value must be 100 or less'
    return refused([
        {
            errorCode: 'E1302',
            message: `DataElement \`${field?.id ?? ''}\` value is not valid: \`${reason}\``,
            trackerType: 'EVENT',
            uid: sent?.event ?? '',
            args: [field?.id ?? '', reason],
        },
    ])
}

const save = (records: LabRecords, payload: Payload, today: string) => {
    const stats = { created: 0, updated: 0 }
    const count = (isNew: boolean) => {
        if (isNew) stats.created++
        else stats.updated++
    }
    for (const enrollment of payload.enrollments) {
        const held = records.enrollments.get(enrollment.enrollment)
        count(held === undefined)
        records.enrollments.set(enrollment.enrollment, {
            ...held,
            ...enrollment,
        })
    }
    for (const { dataValues, ...own } of payload.events) {
        const held = records.events.get(own.event)
        count(held === undefined)
        const values = new Map(
            [...(held?.dataValues ?? []), ...dataValues].map((each) => [
                each.dataElement,
                each.value,
            ])
        )
        records.events.set(own.event, {
            ...own,
            createdAt: held?.createdAt ?? `${today}T12:00:00.000`,
            ...(own.status === 'COMPLETED' && {
                completedBy: held?.completedBy ?? LAB_USER.username,
            }),
            ...(held?.notes && { notes: held.notes }),
            dataValues: [...values].flatMap(([dataElement, value]) =>
                value ? [{ dataElement, value }] : []
            ),
        })
    }
    return {
        status: 'OK',
        validationReport: { errorReports: [], warningReports: [] },
        stats: {
            ...stats,
            deleted: 0,
            ignored: 0,
            total: stats.created + stats.updated,
        },
    }
}

const programFilter = (params: LabRequest['params']) =>
    /program\.id:eq:(\w+)/.exec(String(params?.filter ?? ''))?.[1]

/** Stores events saved without the server, as the memory source saves them, so each form reads its event back. */
export const keepEvents = (
    records: LabRecords,
    today: string,
    events: readonly unknown[]
) => {
    save(records, payloadSchema.parse({ events }), today)
}

/**
 * What the lab's DHIS2 answers for one example's visit (`labVisit` of the settings' example), from and into `records`, which hold what the visit saves until
 * the next run. How slowly, or whether at all, is the lab network's call.
 */
export const answer = (visit: LabVisit, records: LabRecords) => {
    const programs = new Map(
        visit.programs.map((program) => [program.id, program])
    )
    return (request: LabRequest, type: RequestType = 'read') => {
        const { params } = request
        switch (request.resource) {
            case 'programs': {
                if (request.id === undefined) {
                    const atClinic = String(params?.filter ?? '').includes(
                        `organisationUnits.id:eq:${CLINIC}`
                    )
                    return {
                        programs: atClinic
                            ? visit.programs.map(programJson)
                            : [],
                    }
                }
                const program = programs.get(request.id)
                if (program === undefined) {
                    throw httpError(404, `Program ${request.id} not found`)
                }
                return programJson(program)
            }
            case 'system/info':
                return { calendar: 'iso8601', dateFormat: 'yyyy-MM-dd' }
            case 'tracker/trackedEntities':
                if (request.id !== PERSON) {
                    throw httpError(
                        404,
                        `Tracked entity ${request.id} not found`
                    )
                }
                return {
                    trackedEntity: PERSON,
                    trackedEntityType: PERSON_TYPE,
                    attributes: [],
                    enrollments: [...records.enrollments.values()],
                }
            case 'tracker/events': {
                if (request.id === undefined) {
                    const program = params?.program ?? ''
                    return {
                        events: [...records.events.values()].filter(
                            (event) => event.program === program
                        ),
                    }
                }
                const event = records.events.get(request.id)
                if (event === undefined) {
                    throw httpError(404, `Event ${request.id} not found`)
                }
                return event
            }
            case 'tracker/enrollments': {
                const withEvents = (enrollment: LabEnrollment) => ({
                    ...enrollment,
                    events: [...records.events.values()].filter(
                        (event) => event.enrollment === enrollment.enrollment
                    ),
                })
                if (request.id === undefined) {
                    const ids = new Set((params?.enrollments ?? '').split(','))
                    return {
                        enrollments: [...records.enrollments.values()]
                            .filter(({ enrollment }) => ids.has(enrollment))
                            .map(withEvents),
                    }
                }
                const enrollment = records.enrollments.get(request.id)
                if (enrollment === undefined) {
                    throw httpError(404, `Enrollment ${request.id} not found`)
                }
                return withEvents(enrollment)
            }
            case 'tracker': {
                if (type !== 'create') {
                    throw httpError(405, `The lab does not ${type} tracker`)
                }
                const payload = payloadSchema.parse(request.data)
                if (visit.refuse) {
                    throw refusal(visit, payload)
                }
                return save(records, payload, visit.today)
            }
            case 'programRules': {
                const program = programs.get(programFilter(params) ?? '')
                return {
                    programRules:
                        program?.stages.flatMap(({ rules }) => rules) ?? [],
                }
            }
            case 'programRuleVariables': {
                const program = programs.get(programFilter(params) ?? '')
                return {
                    programRuleVariables:
                        program?.stages.flatMap(({ variables }) => variables) ??
                        [],
                }
            }
            case 'constants':
                return { constants: [] }
            case 'me':
                return { authorities: [], userRoles: [], userGroups: [] }
            case 'organisationUnits': {
                if (request.id !== CLINIC) {
                    throw httpError(404, `Org unit ${request.id} not found`)
                }
                const fields = new Set((params?.fields ?? 'path').split(','))
                return Object.fromEntries(
                    Object.entries({
                        path: `/${CLINIC}`,
                        displayName: CLINIC_NAME,
                    }).filter(([field]) => fields.has(field))
                )
            }
            default:
                throw new Error(
                    `The visit form lab does not serve ${request.resource}`
                )
        }
    }
}
