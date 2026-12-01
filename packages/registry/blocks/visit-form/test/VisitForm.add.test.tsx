import { page, userEvent } from 'vitest/browser'
import type { Locator } from 'vitest/browser'
import {
    addable,
    addForm,
    addOpener,
    editable,
    formOf,
    HERD,
    loaded,
    openAdd,
    renderVisit,
} from './serve'

const find = () => page.getByRole('combobox', { name: 'Find a form' })
const names = (locator: Locator) =>
    locator.elements().map((each) => each.textContent)
const programmes = () =>
    page
        .getByRole('listbox')
        .getByRole('group')
        .elements()
        .map((group) =>
            document
                .getElementById(group.getAttribute('aria-labelledby') ?? '')
                ?.textContent?.trim()
        )
const formsIn = (programme: string) =>
    names(page.getByRole('group', { name: programme }).getByRole('option'))

test('groups form names under their programme: due for her, then her programmes, then the rest', async () => {
    const { requests } = await renderVisit()
    await loaded()
    await openAdd()
    await expect.element(addable(/^Follow-up$/)).toBeVisible()
    expect(names(page.getByRole('option'))).toEqual([
        'Follow-up',
        'Child visit',
        'Malaria test',
        'Malaria review',
        'Nutrition check',
    ])
    expect(programmes()).toEqual(['Child health', 'Malaria care', 'Nutrition'])
    expect(formsIn('Child health')).toEqual(['Follow-up', 'Child visit'])
    expect(formsIn('Malaria care')).toEqual(['Malaria test', 'Malaria review'])
    expect(formsIn('Nutrition')).toEqual(['Nutrition check'])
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
    await openAdd()
    const before = requests.length
    await userEvent.fill(find(), 'malar')
    await expect.element(addable(/^Malaria test$/)).toBeVisible()
    expect(names(page.getByRole('option'))).toEqual([
        'Malaria test',
        'Malaria review',
    ])
    expect(programmes()).toEqual(['Malaria care'])
    expect(requests).toHaveLength(before)

    await userEvent.fill(find(), 'zzz')
    await expect.element(page.getByText('No form matches')).toBeVisible()
    expect(page.getByRole('option').elements()).toEqual([])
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
    await expect.element(addOpener()).toHaveFocus()

    await addForm(/^Child visit/)
    const child = formOf('Child visit · Child health')
    await editable('Child visit · Child health')
    await userEvent.click(child.getByRole('textbox', { name: 'Weight (kg)' }))
    await userEvent.keyboard('12{Tab}')
    await userEvent.click(page.getByRole('button', { name: 'Save' }))
    await expect.element(page.getByText('Saved', { exact: true })).toBeVisible()
    expect(child.getByRole('button', { name: /^Remove/ }).query()).toBeNull()
})
