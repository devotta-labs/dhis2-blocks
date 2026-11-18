import { page, userEvent } from 'vitest/browser'
import {
    addForm,
    editable,
    formOf,
    loaded,
    MALARIA,
    MALARIA_TEST,
    NUTRITION_CHECK,
    PHONE,
    renderVisit,
    SEX,
    TODAY,
} from './serve'

const MALARIA_FORM = 'Malaria test · Malaria care'
const NUTRITION_FORM = 'Nutrition check · Nutrition'

const weigh = async (heading: string, kg: string) => {
    await editable(heading)
    await userEvent.click(
        formOf(heading).getByRole('textbox', { name: 'Weight (kg)' })
    )
    await userEvent.keyboard(`${kg}{Tab}`)
}

test('a form in a new programme asks for the mandatory attributes she lacks', async () => {
    await renderVisit()
    await loaded()
    await addForm(/^Malaria test/)
    await addForm(/^Nutrition check/)
    await expect
        .element(formOf(MALARIA_FORM).getByRole('textbox', { name: 'Phone' }))
        .toBeVisible()
    // An attribute with an option set is a choice of its options.
    await expect
        .element(formOf(MALARIA_FORM).getByRole('radio', { name: 'Female' }))
        .toBeVisible()
    expect(
        formOf(MALARIA_FORM).getByRole('textbox', { name: 'Sex' }).query()
    ).toBeNull()
    await expect
        .element(formOf(NUTRITION_FORM).getByText('Starts care in Nutrition'))
        .toBeVisible()
    expect(
        formOf(NUTRITION_FORM).getByRole('textbox', { name: 'Phone' }).query()
    ).toBeNull()
})

test('blocks save until the missing mandatory attribute is filled', async () => {
    const { bodies } = await renderVisit()
    await loaded()
    await addForm(/^Malaria test/)
    const malaria = formOf(MALARIA_FORM)
    await weigh(MALARIA_FORM, '50')
    await userEvent.fill(
        malaria.getByRole('textbox', { name: 'Incident date' }),
        '2026-11-10'
    )
    await userEvent.keyboard('{Tab}')
    await userEvent.click(page.getByRole('button', { name: 'Save' }))
    const phone = malaria.getByRole('textbox', { name: 'Phone' })
    await expect.element(phone).toHaveFocus()
    await expect.element(malaria.getByText('Required').first()).toBeVisible()
    expect(bodies()).toEqual([])

    await userEvent.keyboard('555-0100{Tab}')
    await userEvent.click(malaria.getByRole('radio', { name: 'Female' }))
    await userEvent.click(page.getByRole('button', { name: 'Save' }))
    await expect.poll(() => bodies()).toHaveLength(1)
    const [{ enrollments = [], events }] = bodies()
    expect(enrollments).toMatchObject([
        {
            program: MALARIA,
            enrolledAt: TODAY,
            occurredAt: '2026-11-10',
            attributes: [
                { attribute: PHONE, value: '555-0100' },
                { attribute: SEX, value: 'F' },
            ],
        },
    ])
    expect(
        events.find(({ programStage }) => programStage === MALARIA_TEST)
            ?.enrollment
    ).toBe(enrollments[0]?.enrollment)
})

test('asks for an incident date only when the programme shows one', async () => {
    const { bodies } = await renderVisit()
    await loaded()
    await addForm(/^Malaria test/)
    await addForm(/^Nutrition check/)
    await expect
        .element(
            formOf(MALARIA_FORM).getByRole('textbox', { name: 'Incident date' })
        )
        .toBeVisible()
    expect(
        formOf(NUTRITION_FORM)
            .getByRole('textbox', { name: 'Incident date' })
            .query()
    ).toBeNull()

    await userEvent.click(
        formOf(MALARIA_FORM).getByRole('button', {
            name: `Remove ${MALARIA_FORM}`,
        })
    )
    await weigh(NUTRITION_FORM, '20')
    await userEvent.click(page.getByRole('button', { name: 'Save' }))
    await expect.poll(() => bodies()).toHaveLength(1)
    const [{ enrollments = [], events }] = bodies()
    // Without an incident date the visit date is sent; the stage recorded is not scheduled as well.
    expect(enrollments).toMatchObject([
        { enrolledAt: TODAY, occurredAt: TODAY },
    ])
    expect(events.map(({ programStage }) => programStage)).toEqual([
        NUTRITION_CHECK,
    ])
})
