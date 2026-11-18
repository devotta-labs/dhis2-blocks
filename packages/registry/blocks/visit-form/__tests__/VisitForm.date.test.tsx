import { page, userEvent } from 'vitest/browser'
import {
    addForm,
    CHILD,
    editable,
    formOf,
    loaded,
    renderVisit,
    savedChildVisit,
    TODAY,
} from './serve'

const NUTRITION_FORM = 'Nutrition check · Nutrition'
const CHILD_FORM = 'Child visit · Child health'

test("changing the visit date changes a new form's occurredAt", async () => {
    const { bodies } = await renderVisit()
    await loaded()
    await addForm(/^Nutrition check/)
    await editable(NUTRITION_FORM)
    await userEvent.click(
        formOf(NUTRITION_FORM).getByRole('textbox', { name: 'Weight (kg)' })
    )
    await userEvent.keyboard('20{Tab}')
    await userEvent.fill(
        page.getByRole('textbox', { name: 'Visit date' }),
        '2026-11-12'
    )
    await userEvent.keyboard('{Tab}')
    await userEvent.click(page.getByRole('button', { name: 'Save' }))

    await expect.poll(() => bodies()).toHaveLength(1)
    const [{ enrollments = [], events }] = bodies()
    expect(events[0]?.occurredAt?.slice(0, 10)).toBe('2026-11-12')
    expect(enrollments[0]?.enrolledAt).toBe('2026-11-12')
})

test('a saved form keeps its date when the visit date changes, and its own date moves only it', async () => {
    const { bodies } = await renderVisit({
        events: { [CHILD]: [savedChildVisit] },
    })
    await loaded()
    await userEvent.click(
        page.getByRole('button', { name: `Edit ${CHILD_FORM}` })
    )
    await editable(CHILD_FORM)
    await addForm(/^Nutrition check/)
    await editable(NUTRITION_FORM)
    await userEvent.click(
        formOf(NUTRITION_FORM).getByRole('textbox', { name: 'Weight (kg)' })
    )
    await userEvent.keyboard('20{Tab}')
    await userEvent.fill(
        page.getByRole('textbox', { name: 'Visit date' }),
        '2026-11-12'
    )
    await userEvent.keyboard('{Tab}')
    const ownDate = formOf(CHILD_FORM).getByRole('textbox', {
        name: 'Report date',
    })
    await expect.element(ownDate).toHaveValue(TODAY)
    await userEvent.fill(ownDate, '2026-11-15')
    await userEvent.keyboard('{Tab}')
    await userEvent.click(page.getByRole('button', { name: 'Save' }))

    await expect.poll(() => bodies()).toHaveLength(1)
    const [{ events }] = bodies()
    expect(
        events.map(({ event, occurredAt }) => [event, occurredAt?.slice(0, 10)])
    ).toEqual([
        [savedChildVisit.event, '2026-11-15'],
        [expect.any(String), '2026-11-12'],
    ])
    // The saved form stays on the page, whichever day it now belongs to.
    await expect.element(formOf(CHILD_FORM)).toBeVisible()
})

test('reports dirty when a form is added or changed', async () => {
    const onDirtyChange = vi.fn()
    await renderVisit(
        { events: { [CHILD]: [savedChildVisit] } },
        { onDirtyChange }
    )
    await loaded()
    const last = () => onDirtyChange.mock.calls.at(-1)?.[0]
    expect(last()).not.toBe(true)

    await addForm(/^Nutrition check/)
    await expect.poll(last).toBe(true)
    await userEvent.click(
        page.getByRole('button', { name: `Remove ${NUTRITION_FORM}` })
    )
    await expect.poll(last).toBe(false)

    await userEvent.click(
        page.getByRole('button', { name: `Edit ${CHILD_FORM}` })
    )
    await editable(CHILD_FORM)
    await userEvent.click(
        formOf(CHILD_FORM).getByRole('textbox', { name: 'Weight (kg)' })
    )
    await userEvent.keyboard('{Control>}a{/Control}13{Tab}')
    await expect.poll(last).toBe(true)
})

test('a save leaves the visit clean', async () => {
    const onDirtyChange = vi.fn()
    await renderVisit({}, { onDirtyChange })
    await loaded()
    const last = () => onDirtyChange.mock.calls.at(-1)?.[0]
    await addForm(/^Child visit/)
    await editable(CHILD_FORM)
    await userEvent.click(
        formOf(CHILD_FORM).getByRole('textbox', { name: 'Weight (kg)' })
    )
    await userEvent.keyboard('12{Tab}')
    await expect.poll(last).toBe(true)
    await userEvent.click(page.getByRole('button', { name: 'Save' }))
    await expect.poll(last).toBe(false)
})

test('a visit with no date leaves a new form its own date field', async () => {
    await renderVisit({ events: {} }, { date: '' })
    await loaded()
    await addForm(/^Nutrition check/)
    await editable(NUTRITION_FORM)
    await expect
        .element(
            formOf(NUTRITION_FORM).getByRole('textbox', { name: 'Report date' })
        )
        .toBeVisible()
})
