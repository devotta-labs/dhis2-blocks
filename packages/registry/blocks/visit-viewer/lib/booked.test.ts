import type { PersonEvent } from '@/components/visit-form'
import { bookedWith } from './booked'

const DATE = '2026-11-16'

const event = (over: Partial<PersonEvent>) =>
    ({
        event: 'ev000000001',
        program: 'prog0000001',
        programStage: 'stage000001',
        enrollment: 'enrol000001',
        orgUnit: 'clinic00001',
        status: 'SCHEDULE',
        dataValues: [],
        ...over,
    }) satisfies PersonEvent

const visit = event({
    event: 'evVisit0001',
    status: 'COMPLETED',
    occurredAt: `${DATE}T09:30:00.000`,
    createdAt: `${DATE}T09:31:00.000`,
})

describe('bookedWith', () => {
    it('lists an event booked on the day the visit was typed in, for after it', () => {
        const next = event({
            event: 'evNext00001',
            scheduledAt: '2026-12-14T00:00:00.000',
            createdAt: `${DATE}T09:40:00.000`,
        })
        expect(bookedWith({ events: [visit, next] }, [visit], DATE)).toEqual([
            next,
        ])
    })

    it('lists one booked the next morning, when the visit was typed in then too', () => {
        const typedLater = {
            ...visit,
            createdAt: '2026-11-17T08:02:00.000',
        }
        const next = event({
            event: 'evNext00001',
            scheduledAt: '2026-12-14T00:00:00.000',
            createdAt: '2026-11-17T08:05:00.000',
        })
        expect(
            bookedWith({ events: [typedLater, next] }, [typedLater], DATE)
        ).toEqual([next])
    })

    it('leaves out an event booked on another day', () => {
        const unrelated = event({
            event: 'evOther0001',
            scheduledAt: '2026-12-14T00:00:00.000',
            createdAt: '2026-10-02T11:00:00.000',
        })
        expect(
            bookedWith({ events: [visit, unrelated] }, [visit], DATE)
        ).toEqual([])
    })

    it('leaves out an event scheduled on or before the visit', () => {
        const same = event({
            event: 'evSameDay01',
            scheduledAt: `${DATE}T00:00:00.000`,
            createdAt: `${DATE}T09:40:00.000`,
        })
        const earlier = event({
            event: 'evEarlier01',
            scheduledAt: '2026-11-01T00:00:00.000',
            createdAt: `${DATE}T09:40:00.000`,
        })
        expect(
            bookedWith({ events: [visit, same, earlier] }, [visit], DATE)
        ).toEqual([])
    })

    it("leaves out the visit's own events, though they match", () => {
        const own = event({
            event: 'evOwn000001',
            scheduledAt: '2026-12-14T00:00:00.000',
            createdAt: `${DATE}T09:40:00.000`,
        })
        expect(
            bookedWith({ events: [visit, own] }, [visit, own], DATE)
        ).toEqual([])
    })

    it('leaves out an event with no day it was created, and needs a visit event with one', () => {
        const undated = event({
            event: 'evUndated01',
            scheduledAt: '2026-12-14T00:00:00.000',
        })
        expect(bookedWith({ events: [visit, undated] }, [visit], DATE)).toEqual(
            []
        )
        const next = event({
            event: 'evNext00001',
            scheduledAt: '2026-12-14T00:00:00.000',
            createdAt: `${DATE}T09:40:00.000`,
        })
        expect(
            bookedWith(
                { events: [next] },
                [{ ...visit, createdAt: undefined }],
                DATE
            )
        ).toEqual([])
    })

    it("leaves out what was booked with one of the visit's events, at an earlier visit", () => {
        const booked = event({
            ...visit,
            scheduledAt: `${DATE}T00:00:00.000`,
            createdAt: '2026-10-19T10:00:00.000',
        })
        const bookedThen = event({
            event: 'evThen00001',
            scheduledAt: '2026-12-14T00:00:00.000',
            createdAt: '2026-10-19T10:01:00.000',
        })
        expect(
            bookedWith({ events: [booked, bookedThen] }, [booked], DATE)
        ).toEqual([])
    })

    it('leaves out a booking that was skipped, or that she has since come for', () => {
        const skipped = event({
            event: 'evSkipped01',
            status: 'SKIPPED',
            scheduledAt: '2026-12-14T00:00:00.000',
            createdAt: `${DATE}T09:40:00.000`,
        })
        const attended = event({
            event: 'evAttended1',
            status: 'ACTIVE',
            scheduledAt: '2026-12-14T00:00:00.000',
            occurredAt: '2026-12-15T00:00:00.000',
            createdAt: `${DATE}T09:40:00.000`,
        })
        const overdue = event({
            event: 'evOverdue01',
            status: 'OVERDUE',
            scheduledAt: '2026-12-01T00:00:00.000',
            createdAt: `${DATE}T09:40:00.000`,
        })
        expect(
            bookedWith(
                { events: [visit, skipped, attended, overdue] },
                [visit],
                DATE
            )
        ).toEqual([overdue])
    })

    it('lists the soonest first', () => {
        const later = event({
            event: 'evLater0001',
            scheduledAt: '2027-02-01T00:00:00.000',
            createdAt: `${DATE}T09:40:00.000`,
        })
        const sooner = event({
            event: 'evSooner001',
            scheduledAt: '2026-12-14T00:00:00.000',
            createdAt: `${DATE}T09:41:00.000`,
        })
        expect(
            bookedWith({ events: [visit, later, sooner] }, [visit], DATE)
        ).toEqual([sooner, later])
    })
})
