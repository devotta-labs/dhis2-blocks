import { ATTR, PERSON, PROGRAM } from '../catalogue'
import { KIND } from '../ids'
import { uid } from '../uid'
import type { Value } from './forms'
import type { SeedPerson } from './people'

const text = (value: Value) =>
    value === undefined || value === '' ? undefined : String(value)

export const trackedEntityId = (p: SeedPerson) => uid('trackedEntity', p.key)

/** One nested tracker payload per batch of people: person, enrolment and every form as an event. */
export const toTracker = (people: SeedPerson[], numbers: Map<string, string>) =>
    people.map((p) => {
        const orgUnit = uid(KIND.orgUnit, p.clinic)
        const program = uid(KIND.program, PROGRAM.code)
        const trackedEntity = trackedEntityId(p)
        const enrollment = uid('enrollment', p.key)
        const firstVisit = p.visits[0].date
        const attrs = { ...p.attrs, [ATTR.CLINIC_NUMBER]: numbers.get(p.key) }
        return {
            trackedEntity,
            trackedEntityType: uid(KIND.trackedEntityType, PERSON),
            orgUnit,
            attributes: Object.entries(attrs).flatMap(([code, value]) =>
                value ? [{ attribute: uid(KIND.attribute, code), value }] : []
            ),
            enrollments: [
                {
                    enrollment,
                    trackedEntity,
                    program,
                    orgUnit,
                    status: 'ACTIVE',
                    enrolledAt: firstVisit,
                    occurredAt: firstVisit,
                    events: p.visits.flatMap((v, i) =>
                        v.forms.map((f) => ({
                            event: uid('event', `${p.key}:${i + 1}:${f.stage}`),
                            program,
                            programStage: uid(KIND.stage, f.stage),
                            enrollment,
                            trackedEntity,
                            orgUnit,
                            status: f.active ? 'ACTIVE' : 'COMPLETED',
                            occurredAt: v.date,
                            ...(!f.active && { completedAt: v.date }),
                            dataValues: Object.entries(f.values).flatMap(
                                ([code, value]) => {
                                    const t = text(value)
                                    return t === undefined
                                        ? []
                                        : [
                                              {
                                                  dataElement: uid(
                                                      KIND.dataElement,
                                                      code
                                                  ),
                                                  value: t,
                                              },
                                          ]
                                }
                            ),
                        }))
                    ),
                },
            ],
        }
    })
