import { describe, expect, it } from 'vitest'
import { labVisit } from '../labData'
import { memoryForms } from '../memoryForms'

const named = ({ title, context }: { title: string; context: string }) =>
    `${title} · ${context}`

describe('the memory source made from the lab visit', () => {
    it('opens the clinic visit with its three new forms, and offers every stage', () => {
        const visit = labVisit('clinic', '2026-11-30')
        const { forms, offered } = memoryForms(visit)
        expect(forms.map(named)).toEqual([
            'Check-up · Antenatal care',
            'Vaccine · Immunisation',
            'Lab results · Antenatal care',
        ])
        expect(forms.every(({ saved, eventId }) => !saved && !eventId)).toBe(
            true
        )
        expect(
            forms.map(({ programId, enrollmentId }) => [
                programId,
                enrollmentId,
            ])
        ).toEqual(
            forms.map(({ programId }) => [
                programId,
                visit.programs.find(({ id }) => id === programId)?.enrollmentId,
            ])
        )
        expect(forms.every(({ enrollmentId }) => enrollmentId)).toBe(true)
        expect(offered.map(named)).toEqual([
            'Check-up · Antenatal care',
            'Lab results · Antenatal care',
            'Ultrasound · Antenatal care',
            'Vaccine · Immunisation',
            'Assessment · Nutrition',
        ])
        expect(offered.map(({ programStageId }) => programStageId)).toEqual([
            ...visit.stages.keys(),
        ])
        expect(offered.every(({ saved }) => !saved)).toBe(true)
    })

    it("opens the reopened visit with today's stored events, saved", () => {
        const visit = labVisit('reopened', '2026-11-30')
        const { forms } = memoryForms(visit)
        expect(forms.map(named)).toEqual([
            'Check-up · Antenatal care',
            'Vaccine · Immunisation',
        ])
        expect(forms.map(({ eventId, saved }) => [eventId, saved])).toEqual(
            visit.events.map(({ event }) => [event, true])
        )
        expect(forms.map(({ programStageId }) => programStageId)).toEqual(
            visit.events.map(({ programStage }) => programStage)
        )
    })

    it('opens the stored visit with its three stored forms, and not the visit it booked', () => {
        const visit = labVisit('stored', '2026-11-30')
        const { forms } = memoryForms(visit)
        expect(forms.map(named)).toEqual([
            'Check-up · Antenatal care',
            'Lab results · Antenatal care',
            'Vaccine · Immunisation',
        ])
        expect(forms.every(({ saved, eventId }) => saved && eventId)).toBe(true)
    })

    it('opens a visit that starts care with a form of a programme she is not in', () => {
        const visit = labVisit('startsCare', '2026-11-30')
        const { forms, offered } = memoryForms(visit)
        expect(forms.map(named)).toEqual(['Assessment · Nutrition'])
        expect(forms[0]?.enrollmentId).toBeUndefined()
        expect(forms[0]?.saved).toBe(false)
        expect(
            offered
                .filter(({ enrollmentId }) => enrollmentId === undefined)
                .map(named)
        ).toEqual(['Assessment · Nutrition'])
    })
})
