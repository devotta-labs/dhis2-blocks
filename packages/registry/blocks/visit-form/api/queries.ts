import { queryOptions } from '@tanstack/react-query'
import type { VisitFormClient } from './client'
import {
    eventsResponseSchema,
    PersonResponseSchema,
    ProgramsResponseSchema,
    SettingsResponseSchema,
} from './schemas'
import type { PersonRecord, VisitProgram } from './types'

const PROGRAM_FIELDS =
    'id,displayName,trackedEntityType[id],onlyEnrollOnce,displayIncidentDate,access[data[write]],programStages[id,displayName,sortOrder,repeatable,autoGenerateEvent,minDaysFromStart,generatedByEnrollmentDate,access[data[write]]],programTrackedEntityAttributes[mandatory,searchable,trackedEntityAttribute[id,displayName,valueType,unique,generated,optionSet[id,options[code,displayName]]]]'

const NOTE_FIELDS = 'notes[note,value,storedAt,storedBy,createdBy]'

// Since 2.41 a person read without a programme holds only her type's attributes; her enrolments hold the rest.
// The dates and notes are what a timeline of her shows.
const PERSON_FIELDS = `trackedEntity,trackedEntityType,attributes[attribute,value],enrollments[enrollment,program,orgUnit,status,enrolledAt,occurredAt,completedAt,updatedAt,attributes[attribute,value],${NOTE_FIELDS}]`

// The visit form reads up to the data values; a timeline of her and her observations read the rest.
const EVENT_FIELDS = `event,status,program,programStage,enrollment,orgUnit,occurredAt,scheduledAt,completedBy,createdAt,updatedAt,dataValues[dataElement,value],${NOTE_FIELDS}`

/** Metadata changes rarely; the person's record is read fresh each visit. */
const PROGRAMS_STALE_TIME = 3 * 60 * 60_000

// shortcut: one page per programme, no paging loop; past this many events in a programme only the newest are kept, and the programme is named in `truncated`; upgrade when one needs them all.
const EVENTS_CAP = 1000

export const visitProgramsQueryOptions = (
    client: VisitFormClient,
    orgUnitId: string
) =>
    queryOptions({
        queryKey: ['visit-form', 'programs', orgUnitId],
        queryFn: async ({ signal }): Promise<VisitProgram[]> =>
            (
                await client.query(
                    {
                        resource: 'programs',
                        params: {
                            filter: [
                                'programType:eq:WITH_REGISTRATION',
                                `organisationUnits.id:eq:${orgUnitId}`,
                            ],
                            fields: PROGRAM_FIELDS,
                            paging: false,
                        },
                    },
                    ProgramsResponseSchema,
                    signal
                )
            ).unwrap(),
        staleTime: PROGRAMS_STALE_TIME,
    })

export const visitSettingsQueryOptions = (client: VisitFormClient) =>
    queryOptions({
        queryKey: ['visit-form', 'settings'],
        queryFn: async ({ signal }) =>
            (
                await client.query(
                    {
                        resource: 'system/info',
                        params: { fields: 'calendar,dateFormat' },
                    },
                    SettingsResponseSchema,
                    signal
                )
            ).unwrap(),
        staleTime: PROGRAMS_STALE_TIME,
    })

/**
 * The whole person: her enrolments, then one events request per programme she is enrolled in (2.43 requires `program`
 * on events), concatenated. A host can show her timeline and observations from it without reading her again. A
 * programme whose events cannot be read is named in `unavailable` and the rest are kept; one with more than the cap is
 * named in `truncated`.
 */
export const personRecordQueryOptions = (
    client: VisitFormClient,
    trackedEntityId: string
) =>
    queryOptions({
        queryKey: ['visit-form', 'person', trackedEntityId],
        queryFn: async ({ signal }): Promise<PersonRecord> => {
            const person = (
                await client.query(
                    {
                        resource: 'tracker/trackedEntities',
                        id: trackedEntityId,
                        params: { fields: PERSON_FIELDS },
                    },
                    PersonResponseSchema,
                    signal
                )
            ).unwrap()
            const programs = [
                ...new Set(person.enrollments.map(({ program }) => program)),
            ]
            // One programme that cannot be read leaves the others.
            const eventLists = await Promise.allSettled(
                programs.map((program) =>
                    client.query(
                        {
                            resource: 'tracker/events',
                            params: {
                                trackedEntity: trackedEntityId,
                                program,
                                fields: EVENT_FIELDS,
                                // The page keeps the newest when she has more than it holds.
                                order: 'occurredAt:desc',
                                page: 1,
                                // One more than kept tells whether any were left out.
                                pageSize: EVENTS_CAP + 1,
                            },
                        },
                        eventsResponseSchema(program),
                        signal
                    )
                )
            )
            const record: PersonRecord = {
                ...person,
                events: [],
                unavailable: [],
                truncated: [],
            }
            eventLists.forEach((settled, index) => {
                const program = programs[index] ?? ''
                if (settled.status === 'rejected' || settled.value.isErr()) {
                    record.unavailable.push(program)
                    return
                }
                const events = settled.value.value
                if (events.length > EVENTS_CAP) {
                    record.truncated.push(program)
                }
                record.events.push(...events.slice(0, EVENTS_CAP))
            })
            return record
        },
    })
