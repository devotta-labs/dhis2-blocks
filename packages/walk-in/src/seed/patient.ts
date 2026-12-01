import { daysBetween, type IsoDate } from './dates'

export const HYPERTENSION = 'Hypertension'
export const DIABETES = 'Type 2 diabetes'
export const ASTHMA = 'Asthma'
export const PENICILLIN = 'Penicillin'

/** What the seed knows about a person beyond their attributes: their body, and how their conditions are going. */
export interface Patient {
    sex: 'FEMALE' | 'MALE'
    dob: IsoDate
    adultWeight: number
    adultHeight: number
    allergies?: string
    conditions: string[]
    /** Blood pressure now, and how it moves per review. */
    bp?: { sys: number; dia: number; trend: number }
    glucose?: { now: number; trend: number }
    smokes?: boolean
}

export const ageAt = (p: Patient, date: IsoDate) =>
    daysBetween(p.dob, date) / 365.25

export const weightAt = (p: Patient, age: number) => {
    if (age < 1) return 3.4 + age * 12 * 0.6
    if (age < 10) return 2 * age + 8
    if (age < 18) return 28 + ((p.adultWeight - 28) * (age - 10)) / 8
    return p.adultWeight
}

export const heightAt = (p: Patient, age: number) => {
    if (age < 1) return 50 + age * 12 * 2.1
    if (age < 12) return 77 + age * 6
    if (age < 18) return 149 + ((p.adultHeight - 149) * (age - 12)) / 6
    return p.adultHeight
}
