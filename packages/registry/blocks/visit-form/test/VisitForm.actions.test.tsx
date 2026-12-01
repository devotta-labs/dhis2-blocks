import { page, userEvent } from 'vitest/browser'
import { render } from 'vitest-browser-react'
import { useVisitFormActions } from '../ui/useVisitFormActions'
import { VisitFormAdd } from '../ui/VisitFormAdd'
import { VisitFormDate } from '../ui/VisitFormDate'
import { VisitFormForms } from '../ui/VisitFormForms'
import {
    addable,
    CHILD,
    CHILD_VISIT,
    editable,
    FOLLOW_UP,
    loaded,
    openAdd,
    renderVisit,
    SCHEDULED,
    scheduledFollowUp,
} from './serve'

const Pressers = () => {
    const { addScheduled, addStage } = useVisitFormActions()
    return (
        <>
            <button type="button" onClick={() => addScheduled(SCHEDULED)}>
                Press scheduled
            </button>
            <button type="button" onClick={() => addStage(CHILD_VISIT)}>
                Press child visit
            </button>
            <button type="button" onClick={() => addStage(FOLLOW_UP)}>
                Press follow-up
            </button>
        </>
    )
}

const parts = (
    <>
        <VisitFormDate />
        <Pressers />
        <VisitFormForms />
        <VisitFormAdd />
    </>
)
const events = { events: { [CHILD]: [scheduledFollowUp] } }
const press = (name: string) =>
    userEvent.click(page.getByRole('button', { name }))
const headingOf = (form: string) =>
    page.getByRole('heading', { level: 2, name: form }).getByRole('button')
const regions = () => page.getByRole('region').elements().length

test('addScheduled adds the form of that scheduled event, filling it, and moves focus to its heading', async () => {
    await renderVisit(events, { children: parts })
    await loaded()
    await press('Press scheduled')
    await editable('Follow-up · Child health')
    await expect.element(headingOf('Follow-up · Child health')).toHaveFocus()
})

test('adding what is already on the page adds nothing, unfolds it and moves focus to its heading', async () => {
    await renderVisit(events, { children: parts })
    await loaded()
    await press('Press scheduled')
    await editable('Follow-up · Child health')
    const heading = headingOf('Follow-up · Child health')
    await userEvent.click(heading)
    await expect.element(heading).toHaveAttribute('aria-expanded', 'false')
    const before = regions()
    await press('Press scheduled')
    await expect.element(heading).toHaveAttribute('aria-expanded', 'true')
    await expect.element(heading).toHaveFocus()
    expect(regions()).toBe(before)
})

test('addStage adds a new form of that stage', async () => {
    await renderVisit(events, { children: parts })
    await loaded()
    await press('Press child visit')
    await editable('Child visit · Child health')
    await press('Press child visit')
    await expect
        .poll(
            () =>
                page
                    .getByRole('region', { name: 'Child visit · Child health' })
                    .elements().length
        )
        .toBe(2)
})

test('offerStage keeps a stage out of the dropdown and out of addStage', async () => {
    await renderVisit(events, {
        children: parts,
        offerStage: ({ programStageId }) => programStageId !== CHILD_VISIT,
    })
    await loaded()
    await openAdd()
    await expect.element(addable(/^Follow-up/)).toBeVisible()
    expect(addable(/^Child visit/).query()).toBeNull()
    await userEvent.keyboard('{Escape}')
    await press('Press child visit')
    expect(regions()).toBe(0)
})

test('addEventId and addScheduled still add a scheduled event in a rejected stage', async () => {
    const offerStage = ({ programStageId }: { programStageId: string }) =>
        programStageId !== FOLLOW_UP
    await renderVisit(events, { offerStage, addEventId: SCHEDULED })
    await loaded()
    await editable('Follow-up · Child health')
    await openAdd()
    await expect.element(addable(/^Child visit/)).toBeVisible()
    expect(addable(/^Follow-up/).query()).toBeNull()
})

test('addScheduled adds a scheduled event in a rejected stage', async () => {
    await renderVisit(events, {
        children: parts,
        offerStage: ({ programStageId }) => programStageId !== FOLLOW_UP,
    })
    await loaded()
    await press('Press follow-up')
    expect(regions()).toBe(0)
    await press('Press scheduled')
    await editable('Follow-up · Child health')
})

test('useVisitFormActions outside VisitForm throws, naming the hook', async () => {
    const Bare = () => {
        useVisitFormActions()
        return null
    }
    const error = vi.spyOn(console, 'error')
    await expect(render(<Bare />)).rejects.toThrow(
        /useVisitFormActions must be used inside VisitForm/
    )
    error.mockRestore()
})
