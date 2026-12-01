import { ATTR, CLINICS } from '../catalogue'
import { addDays, type IsoDate } from './dates'
import type { Visit } from './forms'
import { FEMALE_NAMES, LAST_NAMES, MALE_NAMES, VILLAGES } from './names'
import type { Random } from './random'
import type { Kind } from './archetypes'
import {
    ASTHMA,
    DIABETES,
    HYPERTENSION,
    type Patient,
    PENICILLIN,
} from './patient'
import { chooseKind, visitOf } from './visits'

/** One person to seed: their attributes (codes to values), their clinic and their visits, oldest first. */
export interface SeedPerson {
    key: string
    clinic: string
    attrs: Record<string, string>
    visits: Visit[]
    /** Set for the people the demo tells a story about. */
    story?: string
}

type ClinicCode = (typeof CLINICS)[number]['code']

/** How many people each clinic gets, besides the story people; the two health centres are the busy ones. */
const SIZES = {
    HARROW: 28,
    PORTAVEN: 28,
    LINDALE: 16,
    STONEFLD: 14,
} satisfies Record<ClinicCode, number>
/** People seen today and yesterday at each clinic. */
const RECENT = {
    HARROW: [3, 3],
    PORTAVEN: [3, 2],
    LINDALE: [2, 2],
    STONEFLD: [2, 1],
} satisfies Record<ClinicCode, [today: number, yesterday: number]>
/** Eighteen months back. */
const SPAN = 540

export const phone = (r: Random) =>
    `07${r.int(10, 99)} ${r.int(100, 999)} ${r.int(100, 999)}`

export const attrsOf = (
    first: string,
    last: string,
    p: Patient,
    village: string,
    phoneNumber: string | undefined
) => {
    const attrs: Record<string, string> = {
        [ATTR.FIRST_NAME]: first,
        [ATTR.LAST_NAME]: last,
        [ATTR.SEX]: p.sex,
        [ATTR.DOB]: p.dob,
        [ATTR.VILLAGE]: village,
    }
    if (phoneNumber) attrs[ATTR.PHONE] = phoneNumber
    if (p.allergies) attrs[ATTR.ALLERGIES] = p.allergies
    if (p.conditions.length) attrs[ATTR.CONDITIONS] = p.conditions.join(', ')
    return attrs
}

/** Ages in years, weighted like a clinic's waiting room: many small children, many adults, some elderly. */
const age = (r: Random) => {
    const roll = r.next()
    if (roll < 0.17) return r.next() * 5
    if (roll < 0.32) return 5 + r.next() * 10
    if (roll < 0.75) return 15 + r.next() * 35
    return 50 + r.next() * 38
}

/** Day offsets before today of each visit, oldest first, distinct. */
const offsetsOf = (
    r: Random,
    p: Patient,
    ageDays: number,
    recent: number | undefined
) => {
    const latest = Math.min(SPAN, ageDays - 14)
    const chronic = p.conditions.length > 0
    const offsets = new Set<number>()
    if (chronic) {
        const count = r.int(4, 9)
        let day = r.int(Math.min(latest, 200), latest)
        for (let i = 0; i < count && day >= 0; i += 1, day -= r.int(30, 75))
            offsets.add(day)
    } else {
        const count = r.pick([1, 1, 2, 2, 2, 3, 3, 4, 5])
        while (offsets.size < count) offsets.add(r.int(0, latest))
    }
    if (recent !== undefined) {
        offsets.delete(Math.min(...offsets))
        offsets.add(recent)
    }
    return [...offsets].sort((a, b) => b - a)
}

/** The visits of one person from day offsets, with the visits they lead to (stitches out after stitches in). */
export const visitsOf = (
    r: Random,
    p: Patient,
    runDate: IsoDate,
    offsets: number[],
    kinds?: Kind[]
) => {
    const plan = offsets.map((offset, i) => ({ offset, kind: kinds?.[i] }))
    const visits: Visit[] = []
    for (let i = 0; i < plan.length; i += 1) {
        const { offset } = plan[i]
        const date = addDays(runDate, -offset)
        const kind = plan[i].kind ?? chooseKind(r, p, date)
        const { forms, next } = visitOf(r, p, date, kind)
        visits.push({ date, forms })
        if (
            next &&
            offset - next.inDays >= 0 &&
            !plan.some((v) => v.offset === offset - next.inDays)
        ) {
            plan.push({ offset: offset - next.inDays, kind: next.kind })
            plan.sort((a, b) => b.offset - a.offset)
        }
    }
    return visits
}

/** People with random histories; `taken` names are not reused. */
export const generatePeople = (
    r: Random,
    runDate: IsoDate,
    taken: readonly string[]
) => {
    const people: SeedPerson[] = []
    const names = new Set(taken)
    CLINICS.forEach(({ code }, c) => {
        const villages = VILLAGES.slice(c * 4, c * 4 + 4)
        const [todayCount, yesterdayCount] = RECENT[code]
        for (let i = 0; i < SIZES[code]; i += 1) {
            const sex = r.chance(0.52) ? 'FEMALE' : 'MALE'
            let first = ''
            let last = ''
            do {
                first = r.pick(sex === 'FEMALE' ? FEMALE_NAMES : MALE_NAMES)
                last = r.pick(LAST_NAMES)
            } while (names.has(`${first} ${last}`))
            names.add(`${first} ${last}`)

            const years = age(r)
            const ageDays = Math.max(40, Math.round(years * 365.25))
            const p: Patient = {
                sex,
                dob: addDays(runDate, -ageDays),
                adultWeight:
                    sex === 'FEMALE' ? r.normal(64, 9) : r.normal(72, 10),
                adultHeight:
                    sex === 'FEMALE' ? r.normal(160, 6) : r.normal(172, 7),
                allergies: r.chance(0.08) ? PENICILLIN : undefined,
                conditions: [
                    ...(years >= 40 && r.chance(0.35) ? [HYPERTENSION] : []),
                    ...(years >= 35 && r.chance(0.15) ? [DIABETES] : []),
                    ...(years >= 5 && r.chance(0.05) ? [ASTHMA] : []),
                ],
                smokes: sex === 'MALE' && years > 18 && r.chance(0.25),
            }
            let recent: number | undefined
            if (i < todayCount) recent = 0
            else if (i < todayCount + yesterdayCount) recent = 1
            const visits = visitsOf(
                r,
                p,
                runDate,
                offsetsOf(r, p, ageDays, recent)
            )
            // Today's visits are still under way; now and then an older form was never completed.
            for (const v of visits)
                v.forms.forEach((f, j) => {
                    f.active =
                        v.date === runDate
                            ? j > 0 && r.chance(0.5)
                            : r.chance(0.02)
                })
            people.push({
                key: `${code}-${i + 1}`,
                clinic: code,
                attrs: attrsOf(
                    first,
                    last,
                    p,
                    r.pick(villages),
                    years > 12 || r.chance(0.7) ? phone(r) : undefined
                ),
                visits,
            })
        }
    })
    return people
}
