import { page, userEvent } from 'vitest/browser'
import { liveRegion } from '../../../test/liveRegion'
import {
    addForm,
    bodyOf,
    CHILD,
    CHILD_VISIT,
    editable,
    formOf,
    loaded,
    NUTRITION_CHECK,
    renderVisit,
    SCHEDULED,
    savedChildVisit,
    scheduledFollowUp,
    WEIGHT,
} from './serve'

const CHILD_FORM = 'Child visit · Child health'
const NUTRITION_FORM = 'Nutrition check · Nutrition'
const FOLLOW_UP_FORM = 'Follow-up · Child health'

const weight = (heading: string) =>
    formOf(heading).getByRole('textbox', { name: 'Weight (kg)' })

const weigh = async (heading: string, kg: string) => {
    await editable(heading)
    await userEvent.click(weight(heading))
    await userEvent.keyboard(`${kg}{Tab}`)
}

const save = () => page.getByRole('button', { name: 'Save' })

test('one Save sends one import with every new or changed form', async () => {
    const { imports, bodies } = await renderVisit({
        events: { [CHILD]: [savedChildVisit, scheduledFollowUp] },
    })
    await loaded()
    // Opened but untouched: it is not sent.
    await userEvent.click(
        page.getByRole('button', { name: `Edit ${CHILD_FORM}` })
    )
    await editable(CHILD_FORM)
    await addForm(/^Nutrition check/)
    await weigh(NUTRITION_FORM, '20')
    await addForm(/^Follow-up/)
    await weigh(FOLLOW_UP_FORM, '14')
    await userEvent.click(save())

    await expect.poll(() => imports()).toHaveLength(1)
    expect(imports()[0]?.params).toMatchObject({
        async: false,
        importStrategy: 'CREATE_AND_UPDATE',
        atomicMode: 'ALL',
    })
    const [{ enrollments = [], events }] = bodies()
    expect(enrollments).toHaveLength(1)
    expect(events.map(({ event }) => event)).not.toContain(
        savedChildVisit.event
    )
    expect(
        events.map(({ programStage, status }) => [programStage, status])
    ).toEqual([
        [NUTRITION_CHECK, 'ACTIVE'],
        ['stgFollow01', 'ACTIVE'],
    ])
    expect(events[1]?.event).toBe(SCHEDULED)
})

test("Complete sends COMPLETED and confirms every form's warnings once", async () => {
    const { bodies } = await renderVisit()
    await loaded()
    await addForm(/^Child visit/)
    await weigh(CHILD_FORM, '120')
    await addForm(/^Nutrition check/)
    await weigh(NUTRITION_FORM, '130')
    await userEvent.click(page.getByRole('button', { name: 'Complete' }))

    const dialog = page.getByRole('alertdialog', { name: 'Complete anyway?' })
    await expect.element(dialog).toBeVisible()
    expect(dialog.getByRole('listitem').elements()).toHaveLength(2)
    expect(bodies()).toEqual([])
    await userEvent.click(
        dialog.getByRole('button', { name: 'Complete anyway' })
    )
    await expect.poll(() => bodies()).toHaveLength(1)
    expect(bodies()[0]?.events.map(({ status }) => status)).toEqual([
        'COMPLETED',
        'COMPLETED',
    ])
    expect(page.getByRole('alertdialog').query()).toBeNull()
})

test('Save, then Complete, sends COMPLETED', async () => {
    const { bodies } = await renderVisit()
    await loaded()
    await addForm(/^Nutrition check/)
    await weigh(NUTRITION_FORM, '20')
    await userEvent.click(save())
    await expect.poll(() => bodies()).toHaveLength(1)
    await expect.element(page.getByText('Visit saved')).toBeVisible()
    const [{ events: saved }] = bodies()

    await userEvent.click(page.getByRole('button', { name: 'Complete' }))
    await expect.poll(() => bodies()).toHaveLength(2)
    expect(
        bodies()[1]?.events.map(({ event, status }) => [event, status])
    ).toEqual([[saved[0]?.event, 'COMPLETED']])
})

test('a Save with nothing to save says so beside the buttons, not only to a screen reader', async () => {
    const { imports } = await renderVisit({
        events: { [CHILD]: [savedChildVisit] },
    })
    await loaded()
    await userEvent.click(
        page.getByRole('button', { name: `Edit ${CHILD_FORM}` })
    )
    await editable(CHILD_FORM)
    await userEvent.click(save())
    await expect
        .poll(() => save().element().parentElement?.textContent)
        .toContain('Nothing to save')
    expect(imports()).toEqual([])
    // An edit makes it something to save.
    await weigh(CHILD_FORM, '1')
    await expect
        .poll(() => save().element().parentElement?.textContent)
        .not.toContain('Nothing to save')
})

test('a form with a field error stops the save and takes focus', async () => {
    const { imports } = await renderVisit()
    await loaded()
    await addForm(/^Child visit/)
    await addForm(/^Nutrition check/)
    await editable(CHILD_FORM)
    await editable(NUTRITION_FORM)
    await userEvent.click(save())
    // Both say what blocks them; only the first takes focus.
    await expect.element(weight(CHILD_FORM)).toHaveFocus()
    await expect
        .element(formOf(NUTRITION_FORM).getByText('Required'))
        .toBeVisible()
    await expect
        .element(
            page
                .getByRole('alert')
                .getByRole('button', { name: CHILD_FORM, exact: true })
        )
        .toBeVisible()
    expect(imports()).toEqual([])
})

test('routes a refused import to its form and keeps the rest', async () => {
    const { imports } = await renderVisit({
        refuse: [
            (data) => {
                const event = bodyOf(data).events.find(
                    ({ programStage }) => programStage === NUTRITION_CHECK
                )
                return {
                    status: 'ERROR',
                    validationReport: {
                        errorReports: [
                            {
                                errorCode: 'E1302',
                                message: `${WEIGHT} is not a valid weight`,
                                trackerType: 'EVENT',
                                uid: event?.event,
                            },
                            {
                                errorCode: 'E1000',
                                message: 'The enrolment was refused',
                                trackerType: 'ENROLLMENT',
                                uid: 'someEnrolmt',
                            },
                        ],
                    },
                }
            },
        ],
    })
    await loaded()
    await addForm(/^Follow-up/)
    await weigh(FOLLOW_UP_FORM, '14')
    await addForm(/^Nutrition check/)
    await weigh(NUTRITION_FORM, '20')
    await addForm(/^Child visit/)
    await weigh(CHILD_FORM, '15')
    await userEvent.click(save())

    await expect.poll(() => imports()).toHaveLength(1)
    await expect
        .element(
            formOf(NUTRITION_FORM).getByText(
                'Weight (kg) is not a valid weight'
            )
        )
        .toBeVisible()
    const alert = page
        .getByRole('alert')
        .filter({ hasText: 'The enrolment was refused' })
    await expect.element(alert).toHaveTextContent("Didn't save")
    await expect.element(weight(FOLLOW_UP_FORM)).toHaveValue('14')
    await expect.element(weight(CHILD_FORM)).toHaveValue('15')
    for (const heading of [FOLLOW_UP_FORM, NUTRITION_FORM, CHILD_FORM]) {
        await expect
            .element(
                formOf(heading).getByRole('button', {
                    name: `Remove ${heading}`,
                })
            )
            .toBeVisible()
    }
    expect(page.getByText('Saved', { exact: true }).query()).toBeNull()
})

test('after a save it calls onSaved with the event and enrolment ids and announces Visit saved', async () => {
    const onSaved = vi.fn()
    const { bodies } = await renderVisit({}, { onSaved })
    await loaded()
    await addForm(/^Nutrition check/)
    await weigh(NUTRITION_FORM, '20')
    await addForm(/^Child visit/)
    await weigh(CHILD_FORM, '15')
    await userEvent.click(save())

    await expect.poll(() => onSaved.mock.calls).toHaveLength(1)
    const [{ enrollments = [], events }] = bodies()
    expect(onSaved).toHaveBeenCalledWith({
        eventIds: events.map(({ event }) => event),
        enrollmentIds: enrollments.map(({ enrollment }) => enrollment),
    })
    await expect.poll(() => liveRegion().textContent).toBe('Visit saved')

    // A second Save sends only what changed since, and her enrolment once.
    await userEvent.click(weight(CHILD_FORM))
    await userEvent.keyboard('{Control>}a{/Control}16{Tab}')
    await userEvent.click(save())
    await expect.poll(() => bodies()).toHaveLength(2)
    expect(bodies()[1]).toEqual({
        events: [expect.objectContaining({ programStage: CHILD_VISIT })],
    })

    // A form that started her care now belongs to that enrolment.
    await userEvent.click(weight(NUTRITION_FORM))
    await userEvent.keyboard('{Control>}a{/Control}21{Tab}')
    await userEvent.click(save())
    await expect.poll(() => bodies()).toHaveLength(3)
    expect(bodies()[2]).toEqual({
        events: [
            expect.objectContaining({
                programStage: NUTRITION_CHECK,
                enrollment: enrollments[0]?.enrollment,
            }),
        ],
    })
})

test("a refusal no field owns is said under its form, and nothing under the other's", async () => {
    const { imports } = await renderVisit({
        refuse: [
            (data) => ({
                status: 'ERROR',
                validationReport: {
                    errorReports: [
                        {
                            errorCode: 'E1000',
                            message: 'The period is closed',
                            trackerType: 'EVENT',
                            uid: bodyOf(data).events.find(
                                ({ programStage }) =>
                                    programStage === NUTRITION_CHECK
                            )?.event,
                        },
                    ],
                },
            }),
        ],
    })
    await loaded()
    await addForm(/^Nutrition check/)
    await weigh(NUTRITION_FORM, '20')
    await addForm(/^Child visit/)
    await weigh(CHILD_FORM, '15')
    await userEvent.click(save())

    await expect.poll(() => imports()).toHaveLength(1)
    await expect
        .element(
            formOf(NUTRITION_FORM)
                .getByRole('alert')
                .filter({ hasText: "Didn't save" })
        )
        .toHaveTextContent('The period is closed')
    expect(
        formOf(CHILD_FORM)
            .getByRole('alert')
            .filter({ hasText: "Didn't save" })
            .query()
    ).toBeNull()
})

test('a folded form keeps what it holds, and unfolds with focus on its field each time a save stops at it', async () => {
    const { imports } = await renderVisit()
    await loaded()
    await addForm(/^Child visit/)
    await weigh(CHILD_FORM, '12')
    const row = (heading: string) =>
        formOf(heading).getByRole('button', { name: heading, exact: true })
    await userEvent.click(row(CHILD_FORM))
    await expect
        .element(row(CHILD_FORM))
        .toHaveAttribute('aria-expanded', 'false')
    await expect.element(weight(CHILD_FORM)).not.toBeInTheDocument()
    // Unfolded, what was typed is still there: the form never left the page.
    await userEvent.click(row(CHILD_FORM))
    await expect.element(weight(CHILD_FORM)).toHaveValue('12')

    await addForm(/^Nutrition check/)
    await editable(NUTRITION_FORM)
    await userEvent.click(row(NUTRITION_FORM))
    await userEvent.click(save())
    // It unfolds, and focus goes to the field that stops it.
    await expect.element(weight(NUTRITION_FORM)).toHaveFocus()
    await expect
        .element(formOf(NUTRITION_FORM).getByText('Required'))
        .toBeVisible()

    // Folded again, a second Save does the same.
    await userEvent.click(row(NUTRITION_FORM))
    await expect.element(weight(NUTRITION_FORM)).not.toBeInTheDocument()
    await userEvent.click(save())
    await expect.element(weight(NUTRITION_FORM)).toHaveFocus()
    expect(imports()).toEqual([])
})
