import { mkdirSync, writeFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { parseArgs } from 'node:util'
import { ApiError, createApi } from '../api'
import { ATTR, COUNTRY, PERSON } from '../catalogue'
import { KIND } from '../ids'
import { today } from '../seed/dates'
import { toTracker } from '../seed/payload'
import { generatePeople, type SeedPerson } from '../seed/people'
import { createRandom } from '../seed/random'
import { stories, STORY_NAMES } from '../seed/stories'
import { uid } from '../uid'

const api = createApi()
const OUT = fileURLToPath(new URL('../../out/', import.meta.url))
const TRACKER =
    '/api/tracker?async=false&importStrategy=CREATE&atomicMode=ALL&reportMode=ERRORS'
const BATCH = 15

const { values } = parseArgs({
    options: { seed: { type: 'string', default: '20261201' } },
})

/** Clinic numbers reserved from the server, so numbers the app generates later never collide with these. */
const reserveNumbers = async (people: SeedPerson[]) => {
    const attribute = uid(KIND.attribute, ATTR.CLINIC_NUMBER)
    const numbers = new Map<string, string>()
    for (const clinic of new Set(people.map((p) => p.clinic))) {
        // First seen, first numbered.
        const holders = people
            .filter((p) => p.clinic === clinic)
            .sort(
                (a, b) =>
                    a.visits[0].date.localeCompare(b.visits[0].date) ||
                    a.key.localeCompare(b.key)
            )
        const reserved = await api.get<{ value: string }[]>(
            `/api/trackedEntityAttributes/${attribute}/generateAndReserve?numberToReserve=${holders.length}&ORG_UNIT_CODE=${clinic}&expiration=3650`
        )
        const sorted = reserved.map((x) => x.value).sort()
        holders.forEach((p, i) => numbers.set(p.key, sorted[i]))
    }
    return numbers
}

const main = async () => {
    const existing = await api.get<{ trackedEntities?: unknown[] }>(
        `/api/tracker/trackedEntities?orgUnits=${uid(KIND.orgUnit, COUNTRY.code)}&orgUnitMode=DESCENDANTS` +
            `&trackedEntityType=${uid(KIND.trackedEntityType, PERSON)}&pageSize=1&fields=trackedEntity`
    )
    if (existing.trackedEntities?.length)
        throw new Error(
            'People already exist on this server; run pnpm walk-in:reset for a fresh database'
        )

    const runDate = today()
    const r = createRandom(Number(values.seed))
    const people = [
        ...stories(runDate),
        ...generatePeople(r, runDate, STORY_NAMES),
    ]
    const numbers = await reserveNumbers(people)
    const entities = toTracker(people, numbers)
    mkdirSync(OUT, { recursive: true })
    writeFileSync(
        `${OUT}seed.json`,
        JSON.stringify({ trackedEntities: entities }, null, 2)
    )

    for (let i = 0; i < entities.length; i += BATCH) {
        const batch = entities.slice(i, i + BATCH)
        try {
            await api.post(TRACKER, { trackedEntities: batch })
        } catch (e) {
            if (!(e instanceof ApiError)) throw e
            const file = `${OUT}failed-batch.json`
            writeFileSync(file, JSON.stringify(e.body, null, 2))
            // SAFETY: a failed tracker import answers with a validation report; anything else reads as no errors.
            const errors = (
                e.body as {
                    validationReport?: {
                        errorReports?: { errorCode: string; message: string }[]
                    }
                }
            ).validationReport?.errorReports
            throw new Error(
                `${e.message} at people ${i + 1}-${i + batch.length}:\n${(
                    errors ?? []
                )
                    .slice(0, 20)
                    .map((x) => `${x.errorCode} ${x.message}`)
                    .join('\n')}\nFull response in ${file}`
            )
        }
        console.log(`people ${i + 1}-${i + batch.length} of ${entities.length}`)
    }

    const visits = people.reduce((n, p) => n + p.visits.length, 0)
    const events = people.reduce(
        (n, p) => n + p.visits.reduce((m, v) => m + v.forms.length, 0),
        0
    )
    console.log(
        `Seeded ${runDate}: ${people.length} people, ${people.length} enrolments, ${visits} visits, ${events} events`
    )
    for (const p of people.filter((x) => x.story))
        console.log(
            `  ${numbers.get(p.key)}  ${p.attrs[ATTR.FIRST_NAME]} ${p.attrs[ATTR.LAST_NAME]}: ${p.story}`
        )
}

main().catch((e) => {
    console.error(e instanceof Error ? e.message : e)
    process.exit(1)
})
