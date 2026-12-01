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
    labVisit,
    PERSON,
    type Example,
    type FormSpec,
} from '../labData'
import { answer, labRecords } from '../labServer'

const TODAY = '2026-11-30'

const serverFor = (example: Example) => {
    const visit = labVisit(example, TODAY)
    return { visit, respond: answer(visit, labRecords(visit)) }
}

/** An example's forms, read as specs. */
const formsOf = (example: Example): readonly FormSpec[] =>
    EXAMPLES[example].forms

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
            // A stored option is one of its field's codes.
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
