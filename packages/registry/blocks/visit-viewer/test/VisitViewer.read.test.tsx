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
    EARLIER,
    formOf,
    loaded,
    renderViewer,
    rowsOf,
    showEarlier,
    stored,
    summarised,
} from './serve'

const childToday = stored({ event: 'evChild0001', weight: '12' })
const ancToday = stored({
    event: 'evAnc000001',
    stageId: ANC_VISIT,
    weight: '64',
})
const childEarlier = stored({
    event: 'evChildOld1',
    day: EARLIER,
    weight: '9',
})

test("shows the visit's stored forms, each as its summary, under the visit's heading", async () => {
    await renderViewer([
        childToday,
        ancToday,
        childEarlier,
        booking('evNext00001', '2026-12-14', '2026-11-16'),
    ])
    await loaded()
    await expect.element(page.getByText('2 forms')).toBeVisible()
    await summarised(CHILD_FORM, 'Weight (kg)')
    expect(rowsOf(CHILD_FORM)).toEqual([['Weight (kg)', '12']])
    await summarised(ANC_FORM, 'Weight (kg)')
    expect(rowsOf(ANC_FORM)).toEqual([['Weight (kg)', '64']])
    expect(page.getByRole('region', { name: /^Follow-up/ }).all()).toEqual([])
    expect(page.getByRole('textbox').all()).toEqual([])
    expect(
        page.getByRole('button', { name: /Save|Complete|Edit/ }).all()
    ).toEqual([])
})

test('a date change shows the visit on that date', async () => {
    await renderViewer([childToday, childEarlier])
    await loaded()
    await summarised(CHILD_FORM, 'Weight (kg)')
    expect(rowsOf(CHILD_FORM)).toEqual([['Weight (kg)', '12']])

    await showEarlier()
    await loaded('Nov 2, 2026')
    await expect
        .element(page.getByText('1 form', { exact: true }))
        .toBeVisible()
    await expect.poll(() => rowsOf(CHILD_FORM)).toEqual([['Weight (kg)', '9']])
})

test('reading her record again shows the visit as it is stored now', async () => {
    const { reread } = await renderViewer([childToday])
    await loaded()
    await summarised(CHILD_FORM, 'Weight (kg)')
    expect(formOf(CHILD_FORM).element().textContent).not.toContain('Completed')
    expect(page.getByRole('region', { name: ANC_FORM }).all()).toEqual([])

    await reread([
        {
            ...stored({ event: 'evChild0001', weight: '14' }),
            status: 'COMPLETED',
            completedBy: 'anna',
        },
        ancToday,
    ])
    await expect
        .element(formOf(CHILD_FORM).getByText('Completed'))
        .toBeVisible()
    await summarised(ANC_FORM, 'Weight (kg)')
    await expect.element(formOf(CHILD_FORM).getByText('14')).toBeVisible()
    await expect.element(page.getByText('2 forms')).toBeVisible()
})

test('says when nothing is recorded on the date, and draws no form', async () => {
    await renderViewer([childEarlier])
    await loaded()
    await expect
        .element(page.getByText('Nothing recorded on this date'))
        .toBeVisible()
    expect(page.getByRole('region').all()).toEqual([])
    expect(page.getByText(/\d forms?$/).all()).toEqual([])
})

const entryOf = (
    key: string,
    saved: boolean,
    {
        trackedEntityId,
        orgUnitId,
    }: { trackedEntityId: string; orgUnitId: string }
) =>
    ({
        key,
        title: saved ? 'Weighing' : 'Measles dose',
        context: 'Under-fives',
        programId: CHILD,
        programStageId: CHILD_VISIT,
        trackedEntityId,
        orgUnitId,
        eventId: saved ? key : undefined,
        enrollmentId: CHILD_ENROLMENT,
        saved,
        occurredAt: saved ? '2026-11-16' : undefined,
        open: !saved,
    }) satisfies VisitEntry

const bookSource: VisitSource<string> = {
    useLoad: () => ({ status: 'ready', loaded: 'book' }),
    useSession: (subject) => ({
        settings: { calendar: 'gregorian', dateFormat: 'YYYY-MM-DD' },
        entries: [
            entryOf('evChild0001', true, subject),
            entryOf('evNewForm01', false, subject),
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

test('a source with no reads draws its stored forms, and leaves out a form not stored, Completed, notes and what was booked', async () => {
    await renderViewer(
        [
            {
                ...childToday,
                status: 'COMPLETED',
                completedBy: 'anna',
                notes: [
                    {
                        note: 'noteOne0001',
                        value: 'Weighed after feeding',
                        storedBy: 'anna',
                    },
                ],
            },
            booking('evNext00001', '2026-12-14', '2026-11-16'),
        ],
        { source: bookSource }
    )
    await loaded()
    const form = 'Weighing · Under-fives'
    await summarised(form, 'Weight (kg)')
    expect(rowsOf(form)).toEqual([['Weight (kg)', '12']])
    expect(page.getByRole('region', { name: /^Measles dose/ }).all()).toEqual(
        []
    )
    await expect
        .element(page.getByText('1 form', { exact: true }))
        .toBeVisible()
    const text = document.body.textContent ?? ''
    for (const absent of [
        'Completed',
        'Notes',
        'Weighed after feeding',
        'Next visits',
    ]) {
        expect(text).not.toContain(absent)
    }
})
