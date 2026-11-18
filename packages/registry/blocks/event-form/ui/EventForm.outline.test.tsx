import { page, userEvent } from 'vitest/browser'
import { render } from 'vitest-browser-react'
import {
    CHILD_VISIT,
    CHILD_VISIT_RULES,
    CHILD_VISIT_VARIABLES,
    childVisitProgram,
} from '../test/childVisit'
import { editable, renderForm, serve } from '../test/serve'
import { sectionAnchorId } from '../lib/outline'
import type { EventFormOutlineState } from '../lib/outline'
import { EventForm } from './EventForm'
import type { EventFormProps } from './EventForm'

const radio = (name: string) => page.getByRole('radio', { name, exact: true })
const textbox = (name: string) => page.getByRole('textbox', { name })

const lastOutline = (onOutlineChange: ReturnType<typeof vi.fn>) =>
    // SAFETY: the form calls it with its outline.
    onOutlineChange.mock.lastCall?.[0] as EventFormOutlineState
const section = (outline: EventFormOutlineState, name: string) =>
    outline.sections.find((each) => each.name === name)

test('named sections are headings at headingLevel', async () => {
    const onOutlineChange = vi.fn()
    await renderForm({}, { onOutlineChange })
    await editable()
    const heading = page.getByRole('heading', {
        level: 2,
        name: 'Measurements',
    })
    await expect.element(heading).toBeVisible()
    await expect.element(heading).toHaveAttribute('tabindex', '-1')
    const { formId } = lastOutline(onOutlineChange)
    await expect
        .element(heading)
        .toHaveAttribute('id', sectionAnchorId(formId, 'labSecMeas1'))
    // The section's fields are still a group named by it.
    await expect
        .element(page.getByRole('group', { name: 'Measurements' }))
        .toBeVisible()
})

test('headingLevel sets the level of the section headings', async () => {
    await renderForm({}, { headingLevel: 3 })
    await editable()
    await expect
        .element(page.getByRole('heading', { level: 3, name: 'Patient' }))
        .toBeVisible()
    expect(
        page.getByRole('heading', { level: 2, name: 'Patient' }).query()
    ).toBeNull()
})

test('onOutlineChange is called once on load and once per change', async () => {
    const onOutlineChange = vi.fn()
    await renderForm({}, { onOutlineChange })
    await editable()
    await expect.poll(() => onOutlineChange.mock.calls).toHaveLength(1)
    expect(section(lastOutline(onOutlineChange), 'Follow-up')?.hidden).toBe(
        true
    )

    await userEvent.click(radio('Referred to clinic'))
    await expect.poll(() => onOutlineChange.mock.calls).toHaveLength(2)
    expect(section(lastOutline(onOutlineChange), 'Follow-up')?.hidden).toBe(
        false
    )

    // A field no rule reads and that is not required changes nothing in the outline.
    await userEvent.click(textbox('Follow-up notes'))
    await userEvent.keyboard('Back in a week{Tab}')
    await expect.element(textbox('Follow-up notes')).not.toHaveFocus()
    expect(onOutlineChange).toHaveBeenCalledTimes(2)

    await userEvent.click(radio('Sent home'))
    await expect.poll(() => onOutlineChange.mock.calls).toHaveLength(3)
    expect(section(lastOutline(onOutlineChange), 'Follow-up')?.hidden).toBe(
        true
    )
})

test('the outline follows a held-back save', async () => {
    const onOutlineChange = vi.fn()
    await renderForm({}, { onOutlineChange })
    await editable()
    expect(section(lastOutline(onOutlineChange), 'Measurements')).toMatchObject(
        {
            missing: 1,
            blocking: 0,
        }
    )
    await page.getByRole('button', { name: 'Save' }).click()
    await expect
        .poll(() => section(lastOutline(onOutlineChange), 'Measurements'))
        .toMatchObject({ missing: 1, blocking: 1 })
})

test('onValuesChange reports committed values once per change', async () => {
    const onValuesChange = vi.fn()
    const server = serve({
        program: childVisitProgram(),
        rules: CHILD_VISIT_RULES,
        variables: CHILD_VISIT_VARIABLES,
    })
    const form = (props: Partial<EventFormProps> = {}) => (
        <EventForm
            programId={CHILD_VISIT.programId}
            programStageId={CHILD_VISIT.stageId}
            orgUnitId={CHILD_VISIT.orgUnitId}
            blame="off"
            onValuesChange={onValuesChange}
            {...props}
        />
    )
    const screen = await render(form(), { wrapper: server.wrapper })
    await editable()
    await expect.poll(() => onValuesChange.mock.calls).toEqual([[{}]])

    // Typed, not yet committed: nothing.
    await userEvent.click(textbox('Temperature (°C)'))
    await userEvent.keyboard('37')
    expect(onValuesChange).toHaveBeenCalledTimes(1)
    await userEvent.keyboard('{Tab}')
    await expect
        .poll(() => onValuesChange.mock.calls)
        .toEqual([[{}], [{ labTempC001: '37' }]])

    await screen.rerender(form({ className: 'again' }))
    await expect.element(textbox('Temperature (°C)')).toHaveValue('37')
    expect(onValuesChange).toHaveBeenCalledTimes(2)
})
