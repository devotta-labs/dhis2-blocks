import type { PersonEvent, PersonRecord } from '../api/types'
import { visitRecord } from './record'

const event = (id: string, program: string): PersonEvent => ({
    event: id,
    program,
    programStage: 'stage',
    enrollment: `en-${program}`,
    orgUnit: 'clinic',
    status: 'ACTIVE',
    occurredAt: '2026-10-01T00:00:00.000',
    dataValues: [],
})
const read = (
    events: PersonEvent[],
    unavailable: string[] = []
): PersonRecord => ({
    trackedEntity: 'te1',
    trackedEntityType: 'person',
    attributes: [],
    enrollments: [],
    events,
    unavailable,
    truncated: [],
})

describe('visitRecord', () => {
    it('is the fresh read when every offered programme loaded', () => {
        const fresh = read([event('e2', 'a')], ['away'])
        expect(visitRecord(read([event('e1', 'a')]), fresh, ['a'])).toBe(fresh)
    })

    it('is nothing when an offered programme has never been read', () => {
        expect(
            visitRecord(undefined, read([event('e1', 'a')], ['b']), ['a', 'b'])
        ).toBeUndefined()
    })

    it("takes the fresh events where they loaded and keeps the earlier ones only where they didn't", () => {
        const held = read([event('a-old', 'a'), event('b-old', 'b')])
        const fresh = read([event('a-new', 'a')], ['b'])
        const merged = visitRecord(held, fresh, ['a', 'b'])
        expect(merged?.events.map(({ event: id }) => id).sort()).toEqual([
            'a-new',
            'b-old',
        ])
        expect(merged?.unavailable).toEqual(['b'])
    })
})
