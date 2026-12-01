import { page, userEvent } from 'vitest/browser'
import { CHILD_FORM, FOLLOW_UP_FORM, parts, save, weigh } from './parts'
import {
    addForm,
    editable,
    formOf,
    loaded,
    renderVisit,
    SCHEDULED,
} from './serve'

const NUTRITION_FORM = 'Nutrition check · Nutrition'

/** A Follow-up she had here today, already in DHIS2. */
const next = () => page.getByRole('button', { name: /^Next: / })
const toggle = (form: string) =>
    formOf(form).getByRole('button', { name: form, exact: true })
const heading3 = (form: string, name: string) =>
    formOf(form).getByRole('heading', { level: 3, name, exact: true })

test('names the first section with required fields left, and jumps there', async () => {
    await renderVisit({}, { addEventId: SCHEDULED, children: parts(null) })
    await loaded()
    await editable(FOLLOW_UP_FORM)
    await expect
        .element(next())
        .toHaveAccessibleName('Next: Measurements · Follow-up')
    await userEvent.click(next())
    await expect.element(heading3(FOLLOW_UP_FORM, 'Measurements')).toHaveFocus()
})

test('after a held-back Save it goes to what is to fix', async () => {
    // Without a visit date, a new form shows its own date field, above its first section.
    await renderVisit(
        { remarksFirstHidden: true, events: {} },
        { children: parts(null), date: '' }
    )
    await loaded()
    await addForm(/^Follow-up/)
    await weigh(FOLLOW_UP_FORM, '12')
    const reportDate = formOf(FOLLOW_UP_FORM).getByRole('textbox', {
        name: 'Report date',
    })
    await expect.element(reportDate).not.toHaveAttribute('readonly')
    await userEvent.fill(reportDate, '')
    await userEvent.keyboard('{Tab}')
    await addForm(/^Child visit/)
    await editable(CHILD_FORM)
    // The Child visit has its weight left; the Follow-up has nothing left.
    await expect.element(next()).toHaveAccessibleName(`Next: ${CHILD_FORM}`)

    await userEvent.click(save())
    // The report date held it back, above the first section, which the rules hide.
    await expect
        .element(next())
        .toHaveAccessibleName('Next: Remarks · Follow-up')
    await userEvent.click(next())
    await expect.element(toggle(FOLLOW_UP_FORM)).toHaveFocus()
})

test('through a folded form it unfolds it and lands on its heading', async () => {
    await renderVisit({}, { addEventId: SCHEDULED, children: parts(null) })
    await loaded()
    await editable(FOLLOW_UP_FORM)
    await addForm(/^Child visit/)
    await weigh(CHILD_FORM, '15')
    await addForm(/^Nutrition check/)
    await weigh(NUTRITION_FORM, '20')
    await userEvent.click(toggle(FOLLOW_UP_FORM))
    await expect
        .element(toggle(FOLLOW_UP_FORM))
        .toHaveAttribute('aria-expanded', 'false')

    await expect
        .element(next())
        .toHaveAccessibleName('Next: Measurements · Follow-up')
    await userEvent.click(next())
    await expect.element(toggle(FOLLOW_UP_FORM)).toHaveFocus()
    await expect
        .element(toggle(FOLLOW_UP_FORM))
        .toHaveAttribute('aria-expanded', 'true')
})

test('there is no Next with nothing left', async () => {
    await renderVisit({}, { addEventId: SCHEDULED, children: parts(null) })
    await loaded()
    await expect.element(next()).toBeVisible()
    await weigh(FOLLOW_UP_FORM, '15')
    await expect.element(next()).not.toBeInTheDocument()
})

test('there is no Next with fewer than three places', async () => {
    await renderVisit({ events: {} }, { children: parts(null) })
    await loaded()
    await addForm(/^Child visit/)
    await editable(CHILD_FORM)
    // Its weight is left, but its heading is the one place.
    await expect
        .element(page.getByText('1 required left', { exact: true }))
        .toBeVisible()
    expect(next().query()).toBeNull()
})
