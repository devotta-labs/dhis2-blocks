import { page, userEvent } from 'vitest/browser'
import { VisitFormAdd } from '../ui/VisitFormAdd'
import { VisitFormDate } from '../ui/VisitFormDate'
import { VisitFormForms } from '../ui/VisitFormForms'
import { loaded, renderVisit, SCHEDULED } from './serve'

const renderRow = async (onAdd?: () => void) => {
    await renderVisit(
        {},
        {
            addEventId: SCHEDULED,
            children: (
                <>
                    <VisitFormDate />
                    <VisitFormForms />
                    <VisitFormAdd look="row" onAdd={onAdd} />
                </>
            ),
        }
    )
    await loaded()
}

const row = () => page.getByText('Add a form', { exact: true })
const find = () => page.getByRole('combobox', { name: 'Find a form' })
const option = (name: string) => page.getByRole('option', { name })
const options = () =>
    page
        .getByRole('option')
        .elements()
        .map((each) => each.textContent)
const headingOf = (form: string) =>
    page.getByRole('heading', { level: 2, name: form }).getByRole('button')

test('Add a form is named for screen readers', async () => {
    await renderRow()
    await expect
        .element(page.getByRole('combobox', { name: 'Add a form' }))
        .toBeVisible()
})

test('a new visit opens with the dropdown closed', async () => {
    await renderVisit(
        {},
        {
            children: (
                <>
                    <VisitFormDate />
                    <VisitFormForms />
                    <VisitFormAdd look="row" />
                </>
            ),
        }
    )
    await loaded()
    await expect.element(row()).toHaveAttribute('aria-expanded', 'false')
    expect(find().query()).toBeNull()
})

test('the row opens a dropdown with its search focused; typing filters the forms, grouped by programme', async () => {
    await renderRow()
    await expect.element(row()).toHaveAttribute('aria-expanded', 'false')
    await userEvent.click(row())
    await expect.element(find()).toHaveFocus()
    await expect.element(row()).toHaveAttribute('aria-expanded', 'true')
    expect(
        page
            .getByRole('listbox')
            .getByRole('group')
            .elements()
            .map((group) =>
                document
                    .getElementById(group.getAttribute('aria-labelledby') ?? '')
                    ?.textContent?.trim()
            )
    ).toEqual(['Child health', 'Malaria care', 'Nutrition'])
    await expect
        .element(
            page
                .getByRole('group', { name: 'Malaria care' })
                .getByRole('option', { name: 'Malaria review' })
        )
        .toBeVisible()

    await userEvent.keyboard('MALAR ')
    await expect.poll(options).toEqual(['Malaria test', 'Malaria review'])
    expect(
        page.getByRole('listbox').getByRole('group').elements()
    ).toHaveLength(1)

    await userEvent.fill(find(), 'zzz')
    await expect.element(page.getByText('No form matches')).toBeVisible()
    expect(page.getByRole('option').elements()).toEqual([])
})

test('keys typed as the row opens, or on the closed row, reach the search', async () => {
    await renderRow()
    row().element().focus()
    await userEvent.keyboard('{Enter}malar')
    await expect.element(find()).toHaveValue('malar')
    await expect.element(find()).toHaveFocus()
    await expect.poll(options).toEqual(['Malaria test', 'Malaria review'])

    await userEvent.keyboard('{Escape}')
    await expect.element(row()).toHaveFocus()
    await userEvent.keyboard('nut')
    await expect.element(find()).toHaveValue('nut')
    await expect.element(find()).toHaveFocus()
})

test('ArrowDown and Enter add the first form, and focus goes to its heading', async () => {
    const onAdd = vi.fn()
    await renderRow(onAdd)
    await userEvent.click(row())
    expect(options()).toEqual([
        'Child visit',
        'Malaria test',
        'Malaria review',
        'Nutrition check',
    ])
    await userEvent.keyboard('{ArrowDown}')
    await expect
        .element(option('Child visit'))
        .toHaveAttribute('data-highlighted')
    await userEvent.keyboard('{Enter}')
    await expect.element(headingOf('Child visit · Child health')).toHaveFocus()
    expect(onAdd).toHaveBeenCalledTimes(1)
    expect(find().query()).toBeNull()
    await expect.element(row()).toHaveAttribute('aria-expanded', 'false')
})

test('Escape closes it and focuses the row', async () => {
    await renderRow()
    await userEvent.click(row())
    await userEvent.keyboard('malaria')
    await userEvent.keyboard('{Escape}')
    await expect.poll(() => find().query()).toBeNull()
    await expect.element(row()).toHaveFocus()
})

test('pressing a form adds it, calling onAdd once for each add', async () => {
    const onAdd = vi.fn()
    await renderRow(onAdd)
    await userEvent.click(row())
    await userEvent.click(option('Nutrition check'))
    await expect.element(headingOf('Nutrition check · Nutrition')).toHaveFocus()
    expect(onAdd).toHaveBeenCalledTimes(1)

    await userEvent.click(row())
    await expect.element(find()).toHaveValue('')
    await userEvent.click(option('Malaria review'))
    await expect
        .element(headingOf('Malaria review · Malaria care'))
        .toHaveFocus()
    expect(onAdd).toHaveBeenCalledTimes(2)
})
