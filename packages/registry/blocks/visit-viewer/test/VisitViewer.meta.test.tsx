import { page } from 'vitest/browser'
import type { VisitEntry, VisitSource } from '@/components/visit-form'
import {
    ANC_FORM,
    ANC_VISIT,
    booking,
    CHILD,
    CHILD_ENROLMENT,
    CHILD_FORM,
    CHILD_VISIT,
    formOf,
    loaded,
    renderViewer,
    stored,
    summarised,
} from './serve'

test('says Completed with its mark, and by whom', async () => {
    await renderViewer([
        stored({
            event: 'evChild0001',
            weight: '12',
            status: 'COMPLETED',
            completedBy: 'anna',
        }),
    ])
    await loaded()
    const mark = formOf(CHILD_FORM).getByText('Completed', { exact: true })
    await expect.element(mark).toBeVisible()
    expect(mark.element().querySelector('svg')).not.toBeNull()
    await expect.element(formOf(CHILD_FORM).getByText('by anna')).toBeVisible()
})

test('says nothing of a status other than completed', async () => {
    await renderViewer([
        stored({ event: 'evChild0001', weight: '12', status: 'ACTIVE' }),
        stored({
            event: 'evAnc000001',
            stageId: ANC_VISIT,
            weight: '60',
            status: 'VISITED',
        }),
    ])
    await loaded()
    await summarised(CHILD_FORM, 'Weight (kg)')
    await summarised(ANC_FORM, 'Weight (kg)')
    const text = document.body.textContent ?? ''
    for (const word of [
        'Completed',
        'Active',
        'Visited',
        'Draft',
        'Unfinished',
        'Required',
    ]) {
        expect(text).not.toContain(word)
    }
})

test('lists the notes, each with who wrote it and when', async () => {
    await renderViewer([
        stored({
            event: 'evChild0001',
            weight: '12',
            notes: [
                {
                    note: 'noteOne0001',
                    value: 'Mother reports fever since Sunday.',
                    storedAt: '2026-11-16T09:41:12.000',
                    storedBy: 'nurse',
                    createdBy: {
                        username: 'nurse',
                        displayName: 'Aminata Sesay',
                    },
                },
                {
                    note: 'noteTwo0001',
                    value: 'Weighed again after feeding.',
                    storedAt: '2026-11-16T10:05:40.000',
                    storedBy: 'clerk',
                },
            ],
        }),
    ])
    await loaded()
    const form = formOf(CHILD_FORM)
    await expect
        .element(form.getByRole('heading', { name: 'Notes' }))
        .toHaveProperty('tagName', 'H4')
    const notes = [...form.element().querySelectorAll('li')].map((note) =>
        [...note.querySelectorAll('p')].map((line) => line.textContent)
    )
    expect(notes).toEqual([
        [
            'Mother reports fever since Sunday.',
            expect.stringMatching(/^Aminata Sesay · Nov 16, 2026/),
        ],
        [
            'Weighed again after feeding.',
            expect.stringMatching(/^clerk · Nov 16, 2026/),
        ],
    ])
})

test('puts a form one level under the visit, and its notes one under the form', async () => {
    await renderViewer(
        [
            stored({
                event: 'evChild0001',
                weight: '12',
                notes: [{ note: 'note0000001', value: 'Seen with her mother' }],
            }),
        ],
        { headingLevel: 3 }
    )
    await loaded()
    await summarised(CHILD_FORM, 'Weight (kg)')
    const level = (name: string) =>
        page.getByRole('heading', { name }).element().tagName
    expect(level('Visit on Nov 16, 2026')).toBe('H3')
    expect(level(CHILD_FORM)).toBe('H4')
    expect(level('Notes')).toBe('H5')
})

test('has no notes heading for a form without notes', async () => {
    await renderViewer([stored({ event: 'evChild0001', weight: '12' })])
    await loaded()
    await summarised(CHILD_FORM, 'Weight (kg)')
    expect(page.getByRole('heading', { name: 'Notes' }).all()).toEqual([])
})

test('lists what was booked in the same sitting under Next visits, and nothing else', async () => {
    await renderViewer([
        stored({ event: 'evChild0001', weight: '12' }),
        booking('evNext00001', '2026-12-14', '2026-11-16'),
        booking('evOther0001', '2026-11-30', '2026-10-01'),
    ])
    await loaded()
    const booked = page.getByRole('region', { name: 'Next visits' })
    await expect.element(booked).toBeVisible()
    expect(
        [...booked.element().querySelectorAll('li')].map(
            (row) => row.textContent
        )
    ).toEqual(['Follow-up · Child health Dec 14, 2026'])
})

test('has no Next visits with nothing booked', async () => {
    await renderViewer([
        stored({ event: 'evChild0001', weight: '12' }),
        booking('evOther0001', '2026-11-30', '2026-10-01'),
    ])
    await loaded()
    await summarised(CHILD_FORM, 'Weight (kg)')
    expect(page.getByRole('region', { name: 'Next visits' }).all()).toEqual([])
})

const entryOf = (
    key: string,
    occurredAt: string,
    {
        trackedEntityId,
        orgUnitId,
    }: { trackedEntityId: string; orgUnitId: string }
) =>
    ({
        key,
        title: key === 'evChild0001' ? 'Weighing' : 'Second weighing',
        context: 'Under-fives',
        programId: CHILD,
        programStageId: CHILD_VISIT,
        trackedEntityId,
        orgUnitId,
        eventId: key,
        enrollmentId: CHILD_ENROLMENT,
        saved: true,
        occurredAt,
        open: false,
    }) satisfies VisitEntry

const twoDaysSource: VisitSource<string> = {
    useLoad: () => ({ status: 'ready', loaded: 'book' }),
    useSession: (subject) => ({
        settings: { calendar: 'gregorian', dateFormat: 'YYYY-MM-DD' },
        entries: [
            entryOf('evChild0001', subject.date, subject),
            entryOf('evChild0002', '2026-11-15', subject),
        ],
        addable: [],
        add: () => undefined,
        addScheduled: () => undefined,
        addStage: () => undefined,
        remove: () => {},
        open: () => {},
        asks: [],
        answer: () => {},
        begin: () => [],
        lacking: () => [],
        save: async () => ({ ok: true, eventIds: [], enrollmentIds: [] }),
    }),
}

test("dates a form only when its day is not the visit's", async () => {
    await renderViewer(
        [
            stored({ event: 'evChild0001', weight: '12' }),
            stored({ event: 'evChild0002', weight: '13', day: '2026-11-15' }),
        ],
        { source: twoDaysSource }
    )
    await loaded()
    const own = formOf('Weighing · Under-fives')
    const other = formOf('Second weighing · Under-fives')
    await expect.element(other.getByText('Dated Nov 15, 2026')).toBeVisible()
    await summarised('Weighing · Under-fives', 'Weight (kg)')
    expect(own.element().textContent).not.toContain('Dated')
})
