import { STAGES } from '../catalogue'
import { ARCHETYPES, type Kind, type Plan } from './archetypes'
import type { IsoDate } from './dates'
import { ageAt, ASTHMA, DIABETES, HYPERTENSION, type Patient } from './patient'
import type { Random } from './random'

const WEIGHTS = {
    infant: [
        ['malaria', 3],
        ['pneumonia', 3],
        ['diarrhoea', 3],
        ['cold', 3],
        ['feverNoMalaria', 2],
        ['skin', 1],
        ['checkup', 2],
        ['worms', 1],
    ],
    child: [
        ['malaria', 3],
        ['cold', 3],
        ['injury', 1.5],
        ['graze', 1],
        ['diarrhoea', 1],
        ['skin', 1.5],
        ['scabies', 1],
        ['worms', 1],
        ['checkup', 1],
        ['eyeEar', 1.5],
        ['pneumonia', 1],
        ['feverNoMalaria', 1],
    ],
    adult: [
        ['malaria', 2],
        ['cold', 2],
        ['injury', 1.5],
        ['graze', 0.5],
        ['uti', 1],
        ['skin', 1],
        ['backPain', 1.5],
        ['checkup', 1.5],
        ['diarrhoea', 1],
        ['gastritis', 1],
        ['dental', 0.5],
        ['eyeEar', 0.7],
        ['anaemia', 0.5],
        ['feverNoMalaria', 1],
    ],
} satisfies Record<'infant' | 'child' | 'adult', [Kind, number][]>

const weighted = (r: Random, choices: [Kind, number][]) => {
    let roll = r.next() * choices.reduce((sum, [, w]) => sum + w, 0)
    for (const [kind, w] of choices) if ((roll -= w) < 0) return kind
    return choices[0][0]
}

/** What brings a person in: a review of their long-term condition most times, otherwise whatever is going round. */
export const chooseKind = (r: Random, p: Patient, date: IsoDate) => {
    const reviews: Kind[] = [
        ...(p.conditions.includes(HYPERTENSION)
            ? (['hypertension'] as const)
            : []),
        ...(p.conditions.includes(DIABETES) ? (['diabetes'] as const) : []),
        ...(p.conditions.includes(ASTHMA) ? (['asthma'] as const) : []),
    ]
    if (reviews.length && r.chance(0.7)) return r.pick(reviews)
    const age = ageAt(p, date)
    let group: keyof typeof WEIGHTS = 'adult'
    if (age < 5) group = 'infant'
    else if (age < 15) group = 'child'
    // Urine infections are mostly women's; anaemia here is seeded for women only.
    const weight = (k: Kind, w: number) => {
        if (k === 'uti') return p.sex === 'FEMALE' ? w * 2 : w * 0.3
        if (k === 'anaemia' && p.sex === 'MALE') return 0
        return w
    }
    const choices = WEIGHTS[group].map(
        ([k, w]) => [k, weight(k, w)] satisfies [Kind, number]
    )
    return weighted(r, choices)
}

const ORDER = new Map(STAGES.map((s, i) => [s.code, i]))

/** The forms of one visit, between one and six, in the order the add menu lists them; never two of one stage. */
export const visitOf = (r: Random, p: Patient, date: IsoDate, kind: Kind) => {
    const plan: Plan = ARCHETYPES[kind](r, p, date)
    const forms = [...plan.core]
    for (const f of plan.optional)
        if (forms.length < 6 && r.chance(0.6)) forms.push(f)
    const unique = [...new Map(forms.map((f) => [f.stage, f])).values()]
    unique.sort((a, b) => (ORDER.get(a.stage) ?? 0) - (ORDER.get(b.stage) ?? 0))
    return {
        forms: unique.slice(0, 6),
        next: plan.next,
    }
}
