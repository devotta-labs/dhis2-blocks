import { page, userEvent } from 'vitest/browser'
import { addForm, editable, formOf, HERD, loaded, renderVisit } from './serve'

test('lists form names with the programme as secondary text: due for her, then her programmes, then the rest', async () => {
    const { requests } = await renderVisit()
    await loaded()
    const items = page.getByRole('listitem')
    await expect.element(items.first()).toBeVisible()
    expect(items.elements().map((item) => item.textContent)).toEqual([
        'Follow-up Child health',
        'Child visit Child health',
        'Malaria test Malaria care',
        'Malaria review Malaria care',
        'Nutrition check Nutrition',
    ])
    // One flat list, with no headings.
    expect(page.getByRole('group').elements()).toEqual([])
    await expect
        .element(page.getByRole('button', { name: 'Follow-up Child health' }))
        .toBeVisible()
    // A programme of another tracked entity type is neither offered nor read.
    expect(
        requests.filter(
            ({ resource, params }) =>
                resource === 'tracker/events' && params?.program === HERD
        )
    ).toEqual([])
})

test('typing filters without a request', async () => {
    const { requests } = await renderVisit()
    await loaded()
    const before = requests.length
    await userEvent.fill(
        page.getByRole('searchbox', { name: 'Find a form' }),
        'malar'
    )
    await expect
        .element(page.getByRole('button', { name: /^Malaria test/ }))
        .toBeVisible()
    expect(
        page.getByRole('button', { name: /^Child visit/ }).query()
    ).toBeNull()
    expect(page.getByRole('listitem').elements()).toHaveLength(2)
    expect(requests).toHaveLength(before)

    await userEvent.fill(
        page.getByRole('searchbox', { name: 'Find a form' }),
        'zzz'
    )
    await expect.element(page.getByText('No form matches')).toBeVisible()
})

test('a form can be removed until it is saved', async () => {
    await renderVisit()
    await loaded()
    await addForm(/^Nutrition check/)
    const nutrition = formOf('Nutrition check · Nutrition')
    await expect.element(nutrition).toBeVisible()
    await userEvent.click(
        nutrition.getByRole('button', {
            name: 'Remove Nutrition check · Nutrition',
        })
    )
    expect(nutrition.query()).toBeNull()
    await expect
        .element(page.getByRole('button', { name: 'Add a form' }))
        .toHaveFocus()

    await addForm(/^Child visit/)
    const child = formOf('Child visit · Child health')
    await editable('Child visit · Child health')
    await userEvent.click(child.getByRole('textbox', { name: 'Weight (kg)' }))
    await userEvent.keyboard('12{Tab}')
    await userEvent.click(page.getByRole('button', { name: 'Save' }))
    await expect.element(page.getByText('Saved', { exact: true })).toBeVisible()
    expect(child.getByRole('button', { name: /^Remove/ }).query()).toBeNull()
})
