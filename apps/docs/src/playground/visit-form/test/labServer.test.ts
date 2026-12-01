import {
    PersonResponseSchema,
    ProgramsResponseSchema,
    eventsResponseSchema,
} from '@/components/visit-form/api/schemas'
import { importReportSchema } from '@/components/event-form/lib/importReport'
import {
    programSchema,
    stageFormOf,
} from '@/components/event-form/lib/metadata'
import { ProgramRulesResponseSchema } from '@/components/program-rules/hooks/metadata'
import { describe, expect, it } from 'vitest'
import { z } from 'zod'
import {
    CLINIC,
    EXAMPLES,
    LAB_USER,
    labVisit,
    PERSON,
    type Example,
    type FormSpec,
} from '../labData'
import { answer, keepEvents, labRecords } from '../labServer'

const TODAY = '2026-11-30'

const serverFor = (example: Example) => {
    const visit = labVisit(example, TODAY)
    return { visit, respond: answer(visit, labRecords(visit)) }
}

const formsOf = (example: Example) => {
    const forms: readonly FormSpec[] = EXAMPLES[example].forms
    return forms
}

const fieldsOf = (spec: FormSpec) =>
    spec.sections.flatMap(({ fields }) => fields)

const examples = Object.keys(EXAMPLES).filter(
    (example): example is Example => example in EXAMPLES
)

const programsAtClinic = (respond: ReturnType<typeof serverFor>['respond']) =>
    ProgramsResponseSchema.parse(
        respond({
            resource: 'programs',
            params: {
                filter: [
                    'programType:eq:WITH_REGISTRATION',
                    `organisationUnits.id:eq:${CLINIC}`,
                ],
            },
        })
    )

const person = (respond: ReturnType<typeof serverFor>['respond']) =>
    PersonResponseSchema.parse(
        respond({ resource: 'tracker/trackedEntities', id: PERSON })
    )

const eventsIn = (
    respond: ReturnType<typeof serverFor>['respond'],
    program: string
) =>
    eventsResponseSchema(program).parse(
        respond({ resource: 'tracker/events', params: { program } })
    )

describe('the visit form lab server', () => {
    it.each(examples)(
        '%s: answers her, the programmes, and each form with the fields, sections and rules its spec says',
        (example) => {
            const { visit, respond } = serverFor(example)
            const her = person(respond)
            expect(her.trackedEntity).toBe(PERSON)
            const programs = programsAtClinic(respond)
            expect(programs.map(({ name }) => name).sort()).toEqual([
                'Antenatal care',
                'Immunisation',
                'Nutrition',
            ])
            for (const spec of formsOf(example)) {
                const program = programs.find(
                    ({ name }) => name === spec.programme
                )
                const stage = program?.stages.find(
                    ({ name }) => name === spec.stage
                )
                expect(stage, `${spec.programme} · ${spec.stage}`).toBeDefined()
                const programId = program?.id ?? ''
                const answered = respond({
                    resource: 'programs',
                    id: programId,
                })
                const form = stageFormOf(
                    programSchema.parse(answered),
                    stage?.id ?? ''
                )
                const fields = fieldsOf(spec)
                expect(
                    [...(form?.fields.values() ?? [])].map(({ label }) => label)
                ).toEqual(fields.map(({ name }) => name))
                expect(
                    form?.sections.flatMap(({ fieldIds }) => fieldIds)
                ).toHaveLength(fields.length)
                const named = form?.sections.flatMap((section) =>
                    'name' in section && section.name !== undefined
                        ? [section.name]
                        : []
                )
                expect(named).toEqual(
                    spec.sections.flatMap(({ name }) =>
                        name === undefined ? [] : [name]
                    )
                )
                const filter = `program.id:eq:${programId}`
                const metadata = ProgramRulesResponseSchema.parse({
                    rules: respond({
                        resource: 'programRules',
                        params: { filter },
                    }),
                    variables: respond({
                        resource: 'programRuleVariables',
                        params: { filter },
                    }),
                    constants: respond({ resource: 'constants' }),
                    program: answered,
                    me: respond({ resource: 'me' }),
                })
                const rules = metadata.rules.programRules.filter(
                    (rule) => rule.programStage?.id === stage?.id
                )
                expect(rules).toHaveLength(
                    Object.values(spec.rules ?? {}).length
                )
                expect(spec.enrolled === false).toBe(
                    !her.enrollments.some(
                        (enrollment) => enrollment.program === programId
                    )
                )
            }
            expect(visit.added).toHaveLength(
                formsOf(example).filter(({ saved }) => !saved).length
            )
        }
    )

    it('makes the massive visit of five forms of at least twenty fields each', () => {
        const { visit } = serverFor('massive')
        const forms = visit.added.map((id) => visit.stages.get(id))
        expect(forms).toHaveLength(5)
        expect(forms.map((stage) => stage?.fields.length)).toEqual(
            formsOf('massive').map((spec) => fieldsOf(spec).length)
        )
        for (const stage of forms) {
            expect(stage?.fields.length).toBeGreaterThanOrEqual(20)
        }
    })

    it('gives each form unique field names and each option set unique codes', () => {
        const { visit } = serverFor('massive')
        const stages = [
            ...visit.stages.values(),
            ...labVisit('clinic', TODAY).stages.values(),
        ]
        for (const stage of stages) {
            const names = stage.fields.map(({ name }) => name)
            expect(new Set(names).size, stage.name).toBe(names.length)
            for (const { name, optionSet } of stage.fields) {
                const codes = optionSet?.options.map(({ code }) => code) ?? []
                expect(new Set(codes).size, name).toBe(codes.length)
                expect(codes.every((code) => /^[A-Z0-9_]+$/.test(code))).toBe(
                    true
                )
            }
        }
    })

    it('holds the saved forms of a reopened visit, with the values their specs store', () => {
        const { visit, respond } = serverFor('reopened')
        expect(visit.added).toEqual([])
        const saved = visit.programs.flatMap(({ id }) => eventsIn(respond, id))
        expect(saved).toHaveLength(2)
        for (const event of saved) {
            expect(event.status).toBe('ACTIVE')
            expect(event.occurredAt).toBe(`${TODAY}T09:30:00.000`)
            const stage = visit.stages.get(event.programStage)
            const stored = stage?.fields.flatMap(({ id, saved }) =>
                saved === undefined ? [] : [{ dataElement: id, value: saved }]
            )
            expect(stored?.length).toBeGreaterThan(0)
            expect(event.dataValues).toEqual(stored)
            for (const { dataElement, value } of event.dataValues) {
                const field = stage?.fields.find(({ id }) => id === dataElement)
                if (field?.optionSet) {
                    expect(
                        field.optionSet.options.map(({ code }) => code)
                    ).toContain(value)
                }
            }
        }
    })

    it('books a scheduled event today in the clinic visit', () => {
        const { visit, respond } = serverFor('clinic')
        const scheduled = visit.programs
            .flatMap(({ id }) => eventsIn(respond, id))
            .filter(({ status }) => status === 'SCHEDULE')
        expect(scheduled).toHaveLength(1)
        expect(scheduled[0]?.scheduledAt).toBe(`${TODAY}T00:00:00.000`)
    })

    it('holds the stored visit: completed forms with who completed them, a note, and a visit booked in the same sitting', () => {
        const { visit, respond } = serverFor('stored')
        expect(visit.added).toEqual([])
        const events = visit.programs.flatMap(({ id }) => eventsIn(respond, id))
        const stored = events.filter(({ status }) => status !== 'SCHEDULE')
        expect(stored.map(({ status }) => status)).toEqual([
            'COMPLETED',
            'COMPLETED',
            'ACTIVE',
        ])
        expect(stored[0]).toMatchObject({
            completedBy: LAB_USER.username,
            createdAt: `${TODAY}T09:40:00.000`,
            notes: [
                expect.objectContaining({
                    storedBy: LAB_USER.username,
                    createdBy: LAB_USER,
                }),
            ],
        })
        expect(stored[2]?.completedBy).toBeUndefined()
        const booked = events.filter(({ status }) => status === 'SCHEDULE')
        expect(booked).toEqual([
            expect.objectContaining({
                scheduledAt: '2026-12-28T00:00:00.000',
                createdAt: `${TODAY}T09:55:00.000`,
            }),
        ])
    })

    it('stores the flagged visit with values its rules warn about', () => {
        const { visit } = serverFor('flagged')
        const warned = visit.events.flatMap(({ programStage, dataValues }) => {
            const stage = visit.stages.get(programStage)
            return dataValues.flatMap(({ dataElement, value }) => {
                const name = stage?.fields.find(
                    ({ id }) => id === dataElement
                )?.name
                const warn = stage?.spec.rules?.warn
                if (warn === undefined || warn.field !== name) return []
                const number = Number(value)
                return (warn.above !== undefined && number > warn.above) ||
                    (warn.below !== undefined && number < warn.below)
                    ? [warn.message]
                    : []
            })
        })
        expect(warned).toEqual([
            'Systolic pressure over 140: check for pre-eclampsia',
            'Haemoglobin under 11 g/dL: treat for anaemia',
        ])
    })

    it('dates a new event by the day the import was kept, and keeps its creation day and notes over an update', () => {
        const visit = labVisit('stored', TODAY)
        const records = labRecords(visit)
        const held = visit.events[0]
        keepEvents(records, TODAY, [
            {
                event: 'labKeptEvnt',
                program: held?.program,
                programStage: held?.programStage,
                orgUnit: CLINIC,
                status: 'COMPLETED',
                dataValues: [],
            },
            {
                event: held?.event,
                program: held?.program,
                programStage: held?.programStage,
                orgUnit: CLINIC,
                status: 'ACTIVE',
                dataValues: [],
            },
        ])
        expect(records.events.get('labKeptEvnt')).toMatchObject({
            createdAt: `${TODAY}T12:00:00.000`,
            completedBy: LAB_USER.username,
        })
        const updated = records.events.get(held?.event ?? '')
        expect(updated).toMatchObject({
            status: 'ACTIVE',
            createdAt: held?.createdAt,
            notes: held?.notes,
        })
        expect(updated?.completedBy).toBeUndefined()
    })

    it('asks for the incident date and a phone number of a programme she is not in', () => {
        const { visit, respond } = serverFor('startsCare')
        const nutrition = programsAtClinic(respond).find(
            ({ name }) => name === 'Nutrition'
        )
        expect(nutrition).toMatchObject({
            displayIncidentDate: true,
            attributes: [
                {
                    name: 'Phone number',
                    valueType: 'PHONE_NUMBER',
                    mandatory: true,
                },
            ],
        })
        expect(
            visit.programs.find(({ name }) => name === 'Nutrition')
                ?.enrollmentId
        ).toBeUndefined()
    })

    it('keeps an import, so the next read of her shows its enrolment and events', () => {
        const { visit, respond } = serverFor('startsCare')
        const program = visit.programs.find(({ name }) => name === 'Nutrition')
        const stage = visit.stages.get(visit.added[0] ?? '')
        const field = stage?.fields[0]?.id ?? ''
        const answered = respond(
            {
                resource: 'tracker',
                data: {
                    enrollments: [
                        {
                            enrollment: 'labNewEnrol',
                            trackedEntity: PERSON,
                            program: program?.id,
                            orgUnit: CLINIC,
                            status: 'ACTIVE',
                            enrolledAt: `${TODAY}T00:00:00.000`,
                            occurredAt: `${TODAY}T00:00:00.000`,
                            attributes: [
                                { attribute: 'labAttPhone', value: '555' },
                            ],
                        },
                    ],
                    events: [
                        {
                            event: 'labNewEvent',
                            program: program?.id,
                            programStage: stage?.id,
                            enrollment: 'labNewEnrol',
                            orgUnit: CLINIC,
                            status: 'ACTIVE',
                            occurredAt: `${TODAY}T00:00:00.000`,
                            dataValues: [{ dataElement: field, value: 'Yes' }],
                        },
                    ],
                },
            },
            'create'
        )
        expect(answered).toMatchObject({
            status: 'OK',
            stats: { created: 2 },
        })
        const her = person(respond)
        expect(her.enrollments.map(({ enrollment }) => enrollment)).toContain(
            'labNewEnrol'
        )
        expect(her.attributes).toContainEqual({
            attribute: 'labAttPhone',
            value: '555',
        })
        expect(eventsIn(respond, program?.id ?? '')).toMatchObject([
            {
                event: 'labNewEvent',
                dataValues: [{ dataElement: field, value: 'Yes' }],
            },
        ])
        expect(
            respond({ resource: 'tracker/events', id: 'labNewEvent' })
        ).toMatchObject({ event: 'labNewEvent' })
    })

    it('refuses the save of the refused example on the first form’s second field', () => {
        const { visit, respond } = serverFor('refused')
        const stage = visit.first
        let thrown: unknown
        try {
            respond(
                {
                    resource: 'tracker',
                    data: {
                        events: [
                            {
                                event: 'labNewEvent',
                                program: stage.programId,
                                programStage: stage.id,
                                orgUnit: CLINIC,
                                status: 'ACTIVE',
                                dataValues: [],
                            },
                        ],
                    },
                },
                'create'
            )
        } catch (error) {
            thrown = error
        }
        const { details } = z.object({ details: z.unknown() }).parse(thrown)
        const report = importReportSchema.parse(details)
        expect(report.status).toBe('ERROR')
        expect(report.validationReport.errorReports).toEqual([
            expect.objectContaining({
                uid: 'labNewEvent',
                args: [stage.fields[1]?.id, expect.any(String)],
            }),
        ])
    })

    it('answers 404 for another person or programme, and fails on a resource it does not serve', () => {
        const { respond } = serverFor('clinic')
        expect(() =>
            respond({ resource: 'tracker/trackedEntities', id: 'otherPerson' })
        ).toThrow('not found')
        expect(() =>
            respond({ resource: 'programs', id: 'otherProgrm' })
        ).toThrow('not found')
        expect(() => respond({ resource: 'dataStore' })).toThrow(
            'does not serve dataStore'
        )
    })
})
