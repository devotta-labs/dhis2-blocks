import { page, userEvent } from 'vitest/browser'
import { editable, renderForm } from '../test/serve'

const button = (label: string) =>
    page.getByRole('button', { name: `Earlier values for ${label}` })

const history = {
    labWeight01: [
        { occurredAt: '2026-03-01', value: '12.5' },
        { occurredAt: '2026-02-01T09:30:00.000', value: '11' },
        { occurredAt: '2026-01-01', value: '10' },
    ],
    labTempC001: [{ occurredAt: '2026-03-01', value: '37' }],
    labSexCode1: [{ occurredAt: '2026-03-01', value: 'F' }],
    labFollowUp: [],
}

test('a field with earlier values has a button named Earlier values for its label, and one without has none', async () => {
    await renderForm({}, { history })
    await editable()
    await expect.element(button('Weight (kg)')).toBeVisible()
    expect(button('Paracetamol dose (mg)').query()).toBeNull()
    expect(button('Follow-up date').query()).toBeNull()
})

test('the popover lists value and date, newest first', async () => {
    await renderForm({}, { history })
    await editable()
    await userEvent.click(button('Weight (kg)'))
    const items = page.getByRole('dialog').getByRole('listitem')
    await expect.element(items.nth(0)).toHaveTextContent(/12\.5.*2026/)
    await expect.element(items.nth(1)).toHaveTextContent(/11.*2026/)
    await expect.element(items.nth(2)).toHaveTextContent(/10.*2026/)
    expect(items.elements()).toHaveLength(3)
})

test("values are formatted by the element's value type", async () => {
    await renderForm({}, { history })
    await editable()
    await userEvent.click(button('Sex'))
    await expect
        .element(page.getByRole('dialog').getByRole('listitem'))
        .toHaveTextContent(/Female/)
})

test('a number with two or more values shows a sparkline; one value shows none', async () => {
    await renderForm({}, { history })
    await editable()
    await userEvent.click(button('Weight (kg)'))
    expect(
        page.getByRole('dialog').element().querySelector('polyline')
    ).not.toBeNull()
    await userEvent.keyboard('{Escape}')
    await userEvent.click(button('Temperature (°C)'))
    expect(
        page.getByRole('dialog').element().querySelector('polyline')
    ).toBeNull()
})

test('Escape closes it and returns focus to the button', async () => {
    await renderForm({}, { history })
    await editable()
    await userEvent.click(button('Weight (kg)'))
    await expect.element(page.getByRole('dialog')).toBeVisible()
    await userEvent.keyboard('{Escape}')
    expect(page.getByRole('dialog').query()).toBeNull()
    await expect.element(button('Weight (kg)')).toHaveFocus()
})

test('opening makes no request', async () => {
    const server = await renderForm({}, { history })
    await editable()
    const before = server.requests.length
    await userEvent.click(button('Weight (kg)'))
    await expect.element(page.getByRole('dialog')).toBeVisible()
    expect(server.requests).toHaveLength(before)
})
