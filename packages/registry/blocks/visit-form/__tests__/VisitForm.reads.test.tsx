import { page, userEvent } from 'vitest/browser'
import { z } from 'zod'
import { useVisitFormValue, useVisitFormVisit } from '../ui/contributions'
import {
    addForm,
    CHILD,
    CHILD_ENROLMENT,
    CHILD_VISIT,
    CLINIC,
    editable,
    FOLLOW_UP,
    formOf,
    HERD,
    loaded,
    MALARIA,
    MALARIA_REVIEW,
    MALARIA_TEST,
    NUTRITION,
    renderVisit,
    SCHEDULED,
    savedChildVisit,
    scheduledFollowUp,
    TODAY,
    WEIGHT,
} from './serve'
import {
    CHILD_FORM,
    MALARIA_FORM,
    FOLLOW_UP_FORM,
    weigh,
    save,
    read,
    parts,
} from './parts'

test('a filled scheduled event is not listed by useVisitFormEvents', async () => {
    await renderVisit(
        { events: { [CHILD]: [scheduledFollowUp] } },
        { children: parts() }
    )
    await loaded()
    await expect
        .poll(() => read().events)
        .toEqual({
            [CHILD]: [
                {
                    eventId: SCHEDULED,
                    programStageId: FOLLOW_UP,
                    scheduledAt: '2026-11-20',
                    auto: false,
                    addable: true,
                },
            ],
        })

    await userEvent.click(page.getByRole('button', { name: 'Press scheduled' }))
    await expect.poll(() => read().events).toEqual({})
    expect(read().pressed).toBe(true)
})

test('an event at another clinic is listed as not addable, and addScheduled adds nothing and says so', async () => {
    await renderVisit(
        {
            events: {
                [CHILD]: [{ ...scheduledFollowUp, orgUnit: 'clinic00002' }],
            },
        },
        { children: parts() }
    )
    await loaded()
    await expect
        .poll(() => read().events[CHILD])
        .toMatchObject([{ eventId: SCHEDULED, addable: false }])
    await userEvent.click(page.getByRole('button', { name: 'Press scheduled' }))
    await expect.poll(() => read().pressed).toBe(false)
    expect(read().forms).toEqual([])
})

/** Reads one value of the scheduled Follow-up, counting its renders. */
const renders = { count: 0 }
const Weight = () => {
    const value = useVisitFormValue(SCHEDULED, WEIGHT)
    renders.count += 1
    return <p>Weight read: {value ?? 'none'}</p>
}

test('useVisitFormValue re-renders only on its own value', async () => {
    renders.count = 0
    await renderVisit(
        { events: { [CHILD]: [scheduledFollowUp] } },
        { addEventId: SCHEDULED, children: parts(<Weight />) }
    )
    await loaded()
    await editable(FOLLOW_UP_FORM)
    await expect.element(page.getByText('Weight read: none')).toBeVisible()
    const before = renders.count

    await userEvent.click(
        formOf(FOLLOW_UP_FORM).getByRole('textbox', {
            name: 'Note',
            exact: true,
        })
    )
    await userEvent.keyboard('Well{Tab}')
    await expect
        .element(
            formOf(FOLLOW_UP_FORM).getByRole('textbox', {
                name: 'Note',
                exact: true,
            })
        )
        .toHaveValue('Well')
    expect(renders.count).toBe(before)

    await weigh(FOLLOW_UP_FORM, '14')
    await expect.element(page.getByText('Weight read: 14')).toBeVisible()
    expect(renders.count).toBe(before + 1)
})

test('useVisitFormVisit lists the forms on the page with their ids and dates', async () => {
    await renderVisit(
        { events: { [CHILD]: [savedChildVisit, scheduledFollowUp] } },
        { addEventId: SCHEDULED, children: parts() }
    )
    await loaded()
    await expect
        .poll(() => read())
        .toMatchObject({
            date: TODAY,
            orgUnitId: CLINIC,
            forms: [
                {
                    programId: CHILD,
                    programStageId: CHILD_VISIT,
                    eventId: savedChildVisit.event,
                    enrollmentId: CHILD_ENROLMENT,
                    occurredAt: TODAY,
                },
                {
                    programId: CHILD,
                    programStageId: FOLLOW_UP,
                    eventId: SCHEDULED,
                    enrollmentId: CHILD_ENROLMENT,
                    occurredAt: TODAY,
                },
            ],
        })
})

test('enrolments carry enrolledAt, occurredAt and isNew, live for a new one', async () => {
    await renderVisit({}, { children: parts() })
    await loaded()
    await expect
        .poll(() => read().enrollments)
        .toEqual({
            [CHILD]: {
                enrollmentId: CHILD_ENROLMENT,
                starting: false,
                isNew: false,
                enrolledAt: '2026-01-10',
            },
        })

    await addForm(/^Malaria test/)
    await expect
        .poll(() => read().enrollments[MALARIA])
        .toMatchObject({
            starting: true,
            isNew: true,
            enrolledAt: TODAY,
            occurredAt: TODAY,
        })
    const [{ eventId }] = read().events[MALARIA]
    await userEvent.fill(
        formOf(MALARIA_FORM).getByRole('textbox', { name: 'Incident date' }),
        '2026-11-10'
    )
    await userEvent.keyboard('{Tab}')
    await expect
        .poll(() => read().enrollments[MALARIA])
        .toMatchObject({ enrolledAt: TODAY, occurredAt: '2026-11-10' })
    // Its auto-scheduled review counts from the incident date, and keeps the id it was given when added.
    await expect
        .poll(() => read().events[MALARIA])
        .toEqual([
            {
                eventId,
                programStageId: MALARIA_REVIEW,
                scheduledAt: '2026-11-17',
                auto: true,
                addable: false,
            },
        ])
})

test("a new form's eventId is the id its event is imported and saved under, before and after the save", async () => {
    const onSaved = vi.fn()
    const { bodies } = await renderVisit({}, { children: parts(null), onSaved })
    await loaded()
    await addForm(/^Child visit/)
    await weigh(CHILD_FORM, '15')
    const [{ eventId }] = read().forms
    await userEvent.click(save())

    await expect.poll(() => onSaved.mock.calls).toHaveLength(1)
    expect(bodies()[0]?.events.map(({ event }) => event)).toEqual([eventId])
    expect(onSaved).toHaveBeenCalledWith({
        eventIds: [eventId],
        enrollmentIds: [],
    })
    expect(read().forms).toMatchObject([{ eventId }])
})

test('a visit with no date lists a new enrolment by its id, with nothing it cannot date', async () => {
    await renderVisit({ events: {} }, { date: '', children: parts(null) })
    await loaded()
    await addForm(/^Malaria test/)
    await editable(MALARIA_FORM)
    await expect
        .poll(() => read().enrollments[MALARIA])
        .toEqual({
            enrollmentId: expect.any(String),
            starting: true,
            isNew: true,
        })
    expect(read().events[MALARIA]).toBeUndefined()
})

const Programs = () => {
    const { programs } = useVisitFormVisit()
    return (
        <pre data-testid="programs">
            {JSON.stringify(
                programs.map(({ id, name, stages }) => ({
                    id,
                    name,
                    stages: stages.map((s) => ({
                        id: s.id,
                        canWrite: s.canWrite,
                    })),
                }))
            )}
        </pre>
    )
}

test("useVisitFormVisit lists the clinic's programmes with their stages", async () => {
    await renderVisit({}, { children: parts(<Programs />) })
    await loaded()
    const programs = () =>
        z
            .array(
                z.object({
                    id: z.string(),
                    name: z.string(),
                    stages: z.array(z.unknown()),
                })
            )
            .parse(
                JSON.parse(
                    page.getByTestId('programs').element().textContent ?? '[]'
                )
            )
    await expect
        .poll(() => programs().map(({ name }) => name))
        .toEqual(['Child health', 'Malaria care', 'Nutrition'])
    expect(programs().find(({ id }) => id === MALARIA)?.stages).toEqual([
        { id: MALARIA_TEST, canWrite: true },
        { id: MALARIA_REVIEW, canWrite: true },
    ])
    expect(programs().find(({ id }) => id === NUTRITION)?.stages).toHaveLength(
        1
    )
    // Herd health is for another tracked entity type: the add menu never reads it.
    expect(programs().some(({ id }) => id === HERD)).toBe(false)
})
