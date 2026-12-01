import { useQuery } from '@tanstack/react-query'
import { page, userEvent } from 'vitest/browser'
import { VisitFormAdd } from '../ui/VisitFormAdd'
import { VisitFormDate } from '../ui/VisitFormDate'
import { VisitFormForms } from '../ui/VisitFormForms'
import {
    addable,
    addForm,
    CHILD,
    editable,
    formOf,
    loaded,
    NUTRITION,
    NUTRITION_CHECK,
    PERSON,
    renderVisit,
    SCHEDULED,
    savedChildVisit,
    scheduledFollowUp,
} from './serve'

test('a new visit starts with no forms and the add menu open', async () => {
    await renderVisit({ events: {} })
    await loaded()
    expect(page.getByRole('region').elements()).toEqual([])
    await expect
        .element(page.getByRole('button', { name: 'Add a form' }))
        .toHaveAttribute('aria-expanded', 'true')
    await expect
        .element(page.getByRole('searchbox', { name: 'Find a form' }))
        .toBeVisible()
})

test('a visit with saved events shows them collapsed and editable, each dated on its heading row', async () => {
    await renderVisit({ events: { [CHILD]: [savedChildVisit] } })
    await loaded()
    const saved = formOf('Child visit · Child health')
    await expect.element(saved).toBeVisible()
    expect(
        saved.getByRole('textbox', { name: 'Weight (kg)' }).query()
    ).toBeNull()
    await expect
        .element(page.getByRole('textbox', { name: 'Visit date' }))
        .not.toHaveAttribute('readonly')
    await expect
        .element(page.getByRole('button', { name: 'Add a form' }))
        .toHaveAttribute('aria-expanded', 'false')

    await userEvent.click(
        saved.getByRole('button', { name: 'Edit Child visit · Child health' })
    )
    await editable('Child visit · Child health')
    await expect
        .element(saved.getByRole('textbox', { name: 'Weight (kg)' }))
        .toHaveValue('12')
    await expect
        .element(
            saved.getByRole('button', {
                name: 'Date of Child visit · Child health: Nov 16, 2026',
            })
        )
        .toBeVisible()
    expect(
        saved.getByRole('textbox', { name: 'Report date' }).query()
    ).toBeNull()
    expect(saved.getByRole('button', { name: /^Remove/ }).query()).toBeNull()
})

const RecordFailures = () => {
    const { errorUpdateCount } = useQuery({
        queryKey: ['visit-form', 'person', PERSON],
        enabled: false,
    })
    return <span data-testid="record-failures">{errorUpdateCount}</span>
}

test('a failed refetch of her record keeps the forms and what they hold', async () => {
    const { queryClient, failRecord } = await renderVisit(
        {},
        {
            children: (
                <>
                    <VisitFormDate />
                    <VisitFormForms />
                    <VisitFormAdd />
                    <RecordFailures />
                </>
            ),
        }
    )
    await loaded()
    await addForm(/^Child visit/)
    await editable('Child visit · Child health')
    const weight = formOf('Child visit · Child health').getByRole('textbox', {
        name: 'Weight (kg)',
    })
    await userEvent.click(weight)
    await userEvent.keyboard('12{Tab}')
    failRecord()
    await queryClient.invalidateQueries()
    await expect
        .element(page.getByTestId('record-failures'))
        .toHaveTextContent('1')
    expect(page.getByText('The visit could not be loaded').query()).toBeNull()
    await expect.element(weight).toHaveValue('12')
})

test('a programme of hers whose events cannot be read stops the visit, naming it', async () => {
    await renderVisit({ unreadable: [CHILD] })
    await expect
        .element(page.getByText('The visit could not be loaded'))
        .toBeVisible()
    await expect
        .element(page.getByText('Her forms in Child health could not be read.'))
        .toBeVisible()
    expect(page.getByRole('button', { name: 'Add a form' }).query()).toBeNull()
})

test('a programme the clinic does not run that cannot be read leaves the visit', async () => {
    await renderVisit({
        unreadable: ['progAway001'],
        alsoEnrolledIn: 'progAway001',
    })
    await loaded()
    expect(page.getByText('The visit could not be loaded').query()).toBeNull()
})

test('a programme that cannot be read on a refetch keeps the forms, takes what the others now hold, and says it may be out of date', async () => {
    const { queryClient, failEvents, setEvents } = await renderVisit({
        alsoEnrolledIn: NUTRITION,
    })
    await loaded()
    await expect
        .element(page.getByRole('button', { name: /^Nutrition check/ }))
        .toBeVisible()
    await addForm(/^Child visit/)
    await editable('Child visit · Child health')
    const weight = formOf('Child visit · Child health').getByRole('textbox', {
        name: 'Weight (kg)',
    })
    await userEvent.click(weight)
    await userEvent.keyboard('12{Tab}')
    setEvents(NUTRITION, [
        {
            event: 'evNutrit001',
            status: 'ACTIVE',
            program: NUTRITION,
            programStage: NUTRITION_CHECK,
            enrollment: 'enrolAway01',
            orgUnit: 'ouElsewhere',
            occurredAt: '2026-10-01T00:00:00.000',
            dataValues: [],
        },
    ])
    failEvents(CHILD)
    await queryClient.invalidateQueries()
    await expect
        .element(
            page.getByText(
                'Her forms in Child health could not be read again, so they may be out of date.'
            )
        )
        .toBeVisible()
    expect(page.getByText('The visit could not be loaded').query()).toBeNull()
    await expect.element(weight).toHaveValue('12')
    const toggle = page.getByRole('button', { name: 'Add a form' })
    if (toggle.element().getAttribute('aria-expanded') !== 'true') {
        await userEvent.click(toggle)
    }
    await expect.element(addable(/^Child visit/)).toBeVisible()
    expect(addable(/^Nutrition check/).query()).toBeNull()
})

test("addEventId adds that scheduled event's form at open", async () => {
    await renderVisit(
        { events: { [CHILD]: [scheduledFollowUp] } },
        { addEventId: SCHEDULED }
    )
    await loaded()
    await editable('Follow-up · Child health')
    await expect
        .element(page.getByRole('button', { name: 'Add a form' }))
        .toHaveAttribute('aria-expanded', 'false')
})

test('Cancel hands leaving to the host', async () => {
    const onCancel = vi.fn()
    await renderVisit({ events: {} }, { onCancel })
    await loaded()
    await userEvent.click(page.getByRole('button', { name: 'Cancel' }))
    expect(onCancel).toHaveBeenCalledOnce()
})

test('without onCancel there is no Cancel', async () => {
    await renderVisit({ events: {} })
    await loaded()
    expect(page.getByRole('button', { name: 'Cancel' }).query()).toBeNull()
})
