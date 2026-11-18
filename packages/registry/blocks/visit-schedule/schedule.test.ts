import { describe, expect, it } from 'vitest'
import { stepOf } from './schedule'
import {
    CHECKUP,
    CHECKUP_FOLLOW_UP,
    CONTACT_5,
    FAMILY_PLANNING,
    FP_VISIT,
    KESTRAVA,
    PREGNANCY,
} from './__tests__/kestrava'

describe('stepOf', () => {
    it('finds a sequence step and its programme', () => {
        const found = stepOf(KESTRAVA, CONTACT_5)
        expect(found?.step.label).toBe('ANC contact 5')
        expect(found?.program.programId).toBe(PREGNANCY)
    })

    it('finds a repeat and an on-request step', () => {
        expect(stepOf(KESTRAVA, FP_VISIT)?.program.programId).toBe(
            FAMILY_PLANNING
        )
        expect(stepOf(KESTRAVA, CHECKUP_FOLLOW_UP)?.program.programId).toBe(
            CHECKUP
        )
    })

    it('is undefined for a stage the schedule does not name', () => {
        expect(stepOf(KESTRAVA, 'nope')).toBeUndefined()
    })
})
