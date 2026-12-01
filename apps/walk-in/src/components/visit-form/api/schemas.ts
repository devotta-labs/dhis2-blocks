import { z, type ZodType } from 'zod'
import { parseDhis2Calendar } from '@/components/dhis2-value-display'
import { parseDateFormat } from '@/components/dhis2-value-types'
import type { PersonEvent } from './types'

const flag = z
    .boolean()
    .nullish()
    .transform((value) => value ?? false)

const listOf = <T>(item: ZodType<T>) =>
    z
        .array(item)
        .nullish()
        .transform((items) => items ?? [])

const writeAccess = z
    .object({ data: z.object({ write: flag }).optional() })
    .optional()

const StageSchema = z.object({
    id: z.string(),
    displayName: z.string(),
    sortOrder: z.number().nullish(),
    repeatable: flag,
    autoGenerateEvent: flag,
    minDaysFromStart: z.number().nullish(),
    generatedByEnrollmentDate: flag,
    access: writeAccess,
})

const ProgramAttributeSchema = z.object({
    mandatory: flag,
    searchable: flag,
    trackedEntityAttribute: z.object({
        id: z.string(),
        displayName: z.string(),
        valueType: z.string(),
        unique: flag,
        generated: flag,
        optionSet: z
            .object({
                options: listOf(
                    z.object({ code: z.string(), displayName: z.string() })
                ),
            })
            .nullish(),
    }),
})

const ProgramSchema = z
    .object({
        id: z.string(),
        displayName: z.string(),
        trackedEntityType: z.object({ id: z.string() }),
        onlyEnrollOnce: flag,
        displayIncidentDate: flag,
        access: writeAccess,
        programStages: listOf(StageSchema),
        programTrackedEntityAttributes: listOf(ProgramAttributeSchema),
    })
    .transform((program) => ({
        id: program.id,
        name: program.displayName,
        trackedEntityType: program.trackedEntityType.id,
        onlyEnrollOnce: program.onlyEnrollOnce,
        displayIncidentDate: program.displayIncidentDate,
        canEnroll: program.access?.data?.write ?? false,
        stages: [...program.programStages]
            .sort((a, b) => (a.sortOrder ?? 0) - (b.sortOrder ?? 0))
            .map((stage) => ({
                id: stage.id,
                name: stage.displayName,
                repeatable: stage.repeatable,
                autoGenerateEvent: stage.autoGenerateEvent,
                minDaysFromStart: stage.minDaysFromStart ?? 0,
                generatedByEnrollmentDate: stage.generatedByEnrollmentDate,
                canWrite: stage.access?.data?.write ?? false,
            })),
        attributes: program.programTrackedEntityAttributes.map(
            ({ mandatory, searchable, trackedEntityAttribute: a }) => ({
                id: a.id,
                name: a.displayName,
                valueType: a.valueType,
                unique: a.unique,
                searchable,
                mandatory,
                generated: a.generated,
                ...(a.optionSet && {
                    options: a.optionSet.options.map(
                        ({ code, displayName }) => ({ code, name: displayName })
                    ),
                }),
            })
        ),
    }))

export const ProgramsResponseSchema = z
    .object({ programs: z.array(ProgramSchema) })
    .transform(({ programs }) => programs)

const optionalString = z
    .string()
    .nullish()
    .transform((value) => value ?? undefined)

const NoteSchema = z.object({
    note: z.string().min(1),
    value: z.string(),
    storedAt: optionalString,
    storedBy: optionalString,
    createdBy: z
        .object({ username: z.string(), displayName: optionalString })
        .nullish()
        .transform((user) => user ?? undefined),
})

const EventSchema = z.object({
    event: z.string().min(1),
    status: z.string(),
    program: z.string().nullish(),
    programStage: z.string(),
    enrollment: z.string().nullish(),
    orgUnit: z.string().nullish(),
    occurredAt: z.string().nullish(),
    scheduledAt: z.string().nullish(),
    completedBy: z.string().nullish(),
    createdAt: z.string().nullish(),
    updatedAt: z.string().nullish(),
    followUp: z.boolean().nullish(),
    attributeOptionCombo: z.string().nullish(),
    geometry: z.object({ type: z.string(), coordinates: z.json() }).nullish(),
    assignedUser: z
        .object({ uid: z.string(), username: z.string().nullish() })
        .nullish(),
    notes: listOf(NoteSchema),
    dataValues: listOf(
        z.object({ dataElement: z.string(), value: z.string().nullish() })
    ).transform((values) =>
        values.flatMap(({ dataElement, value }) =>
            value == null ? [] : [{ dataElement, value }]
        )
    ),
})

const toEvent = (event: z.infer<typeof EventSchema>, program: string) => {
    const personEvent: PersonEvent = {
        event: event.event,
        program: event.program ?? program,
        programStage: event.programStage,
        enrollment: event.enrollment ?? '',
        orgUnit: event.orgUnit ?? '',
        status: event.status,
        dataValues: event.dataValues,
        notes: event.notes,
    }
    for (const key of [
        'occurredAt',
        'scheduledAt',
        'completedBy',
        'createdAt',
        'updatedAt',
    ] as const) {
        const value = event[key]
        if (value) {
            personEvent[key] = value
        }
    }
    if (event.followUp != null) {
        personEvent.followUp = event.followUp
    }
    if (event.attributeOptionCombo) {
        personEvent.attributeOptionCombo = event.attributeOptionCombo
    }
    if (event.geometry) {
        personEvent.geometry = event.geometry
    }
    if (event.assignedUser) {
        personEvent.assignedUser = { uid: event.assignedUser.uid }
    }
    return personEvent
}

/** Every recorded version answers `events`; the older `instances` is also read. */
export const eventsResponseSchema = (program: string) =>
    z
        .object({
            events: z.array(EventSchema).optional(),
            instances: z.array(EventSchema).optional(),
        })
        .refine((value) => value.events ?? value.instances, {
            message: 'Tracker response requires events or instances',
        })
        .transform(({ events, instances }) =>
            (events ?? instances ?? []).map((event) => toEvent(event, program))
        )

const AttributeValuesSchema = listOf(
    z.object({ attribute: z.string(), value: z.string().nullish() })
)

const EnrollmentSchema = z.object({
    enrollment: z.string().min(1),
    program: z.string(),
    orgUnit: optionalString,
    status: z.enum(['ACTIVE', 'COMPLETED', 'CANCELLED']),
    enrolledAt: z.string().nullish(),
    occurredAt: optionalString,
    completedAt: optionalString,
    updatedAt: optionalString,
    attributes: AttributeValuesSchema,
    notes: listOf(NoteSchema),
})

/** Every attribute value she holds: her type's, then those only her enrolments hold. */
export const PersonResponseSchema = z
    .object({
        trackedEntity: z.string().min(1),
        trackedEntityType: z.string().min(1),
        attributes: AttributeValuesSchema,
        enrollments: listOf(EnrollmentSchema),
    })
    .transform((person) => ({
        trackedEntity: person.trackedEntity,
        trackedEntityType: person.trackedEntityType,
        attributes: [
            ...new Map(
                [
                    ...person.attributes,
                    ...person.enrollments.flatMap((e) => e.attributes),
                ].flatMap(({ attribute, value }) =>
                    value == null ? [] : [[attribute, value] as const]
                )
            ),
        ].map(([attribute, value]) => ({ attribute, value })),
        enrollments: person.enrollments.map((e) => ({
            enrollment: e.enrollment,
            program: e.program,
            ...(e.orgUnit && { orgUnit: e.orgUnit }),
            status: e.status,
            enrolledAt: e.enrolledAt ?? '',
            ...(e.occurredAt && { occurredAt: e.occurredAt }),
            ...(e.completedAt && { completedAt: e.completedAt }),
            ...(e.updatedAt && { updatedAt: e.updatedAt }),
            notes: e.notes,
        })),
    }))

/** The system calendar and date format, for the visit date, the enrolment's fields and its scheduled days. */
export const SettingsResponseSchema = z
    .object({
        calendar: z.string().nullish(),
        dateFormat: z.string().nullish(),
    })
    .transform((info) => ({
        calendar: parseDhis2Calendar(info.calendar),
        dateFormat: parseDateFormat(info.dateFormat ?? ''),
    }))
