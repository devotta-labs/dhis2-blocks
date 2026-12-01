import { page, userEvent } from 'vitest/browser'
import { render } from 'vitest-browser-react'
import {
    CHILD_VISIT,
    CHILD_VISIT_RULES,
    CHILD_VISIT_VARIABLES,
    childVisitProgram,
} from '../test/childVisit'
import { editable, recorded, renderForm, serve } from '../test/serve'
import { sectionAnchorId } from '../lib/outline'
import type { EventFormOutlineState } from '../lib/outline'
import { EventForm } from './EventForm'
import type { EventFormProps } from './EventForm'

const radio = (name: string) => page.getByRole('radio', { name, exact: true })
const textbox = (name: string) => page.getByRole('textbox', { name })

const lastOutline = (onOutlineChange: ReturnType<typeof vi.fn>) =>
    // SAFETY: the form calls it with its outline.
    onOutlineChange.mock.lastCall?.[0] as EventFormOutlineState
const section = (outline: EventFormOutlineState | undefined, name: string) =>
    outline?.sections.find((each) => each.name === name)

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
    const {
        callback: onOutlineChange,
        values: outlines,
        until: reported,
    } = recorded<EventFormOutlineState>()
    await renderForm({}, { onOutlineChange })
    await editable()
    await reported((values) => values.length > 0)
    expect(outlines).toHaveLength(1)
    expect(section(outlines.at(-1), 'Follow-up')?.hidden).toBe(true)

    await userEvent.click(radio('Referred to clinic'))
    await reported((values) => values.length > 1)
    expect(outlines).toHaveLength(2)
    expect(section(outlines.at(-1), 'Follow-up')?.hidden).toBe(false)

    await userEvent.click(textbox('Follow-up notes'))
    await userEvent.keyboard('Back in a week{Tab}')
    await expect.element(textbox('Follow-up notes')).not.toHaveFocus()
    expect(outlines).toHaveLength(2)

    await userEvent.click(radio('Sent home'))
    await reported((values) => values.length > 2)
    expect(outlines).toHaveLength(3)
    expect(section(outlines.at(-1), 'Follow-up')?.hidden).toBe(true)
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
    const {
        callback: onValuesChange,
        values: reportedValues,
        until: reported,
    } = recorded<Readonly<Record<string, string>>>()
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
    await reported((values) => values.length > 0)
    expect(reportedValues).toEqual([{}])

    await userEvent.click(textbox('Temperature (°C)'))
    await userEvent.keyboard('37')
    expect(reportedValues).toHaveLength(1)
    await userEvent.keyboard('{Tab}')
    await reported((values) => values.length > 1)
    expect(reportedValues).toEqual([{}, { labTempC001: '37' }])

    await screen.rerender(form({ className: 'again' }))
    await expect.element(textbox('Temperature (°C)')).toHaveValue('37')
    expect(reportedValues).toHaveLength(2)
})
