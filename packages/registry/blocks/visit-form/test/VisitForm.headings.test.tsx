import { page, userEvent } from 'vitest/browser'
import { useVisitFormContext } from '../ui/context'
import type { VisitFormNoteFor } from '../ui/context'
import { VisitFormAdd } from '../ui/VisitFormAdd'
import { VisitFormDate } from '../ui/VisitFormDate'
import { VisitFormForms } from '../ui/VisitFormForms'
import {
    addForm,
    CHILD,
    CHILD_VISIT,
    editable,
    formOf,
    loaded,
    renderVisit,
    SCHEDULED,
    NUTRITION_CHECK,
    savedChildVisit,
} from './serve'
import { save, weigh } from './parts'
import { recorded } from '../../event-form/test/serve'

const CHILD_FORM = 'Child visit · Child health'
const NUTRITION_FORM = 'Nutrition check · Nutrition'

test('each form is a section with an h2 "<stage> · <programme>"', async () => {
    await renderVisit({ events: {} })
    await loaded()
    await addForm(/^Child visit/)
    await addForm(/^Nutrition check/)
    for (const name of [CHILD_FORM, NUTRITION_FORM]) {
        await expect
            .element(page.getByRole('heading', { level: 2, name }))
            .toBeVisible()
        expect(formOf(name).element().tagName).toBe('SECTION')
    }
})

test('its sections are h3', async () => {
    await renderVisit({}, { addEventId: SCHEDULED })
    await loaded()
    await editable('Follow-up · Child health')
    await expect
        .element(
            formOf('Follow-up · Child health').getByRole('heading', {
                level: 3,
                name: 'Measurements',
            })
        )
        .toBeVisible()
})

test('with headingLevel 3 a form is an h3 and its sections h4', async () => {
    await renderVisit(
        {},
        {
            addEventId: SCHEDULED,
            children: (
                <>
                    <VisitFormDate />
                    <VisitFormForms headingLevel={3} />
                    <VisitFormAdd />
                </>
            ),
        }
    )
    await loaded()
    await editable('Follow-up · Child health')
    await expect
        .element(
            page.getByRole('heading', {
                level: 3,
                name: 'Follow-up · Child health',
            })
        )
        .toBeVisible()
    await expect
        .element(
            formOf('Follow-up · Child health').getByRole('heading', {
                level: 4,
                name: 'Measurements',
            })
        )
        .toBeVisible()
    expect(page.getByRole('heading', { level: 2 }).elements()).toEqual([])
})

test("a saved form's heading button folds and unfolds it", async () => {
    await renderVisit({ events: { [CHILD]: [savedChildVisit] } })
    await loaded()
    const heading = page.getByRole('heading', { level: 2, name: CHILD_FORM })
    const toggle = heading.getByRole('button', { name: CHILD_FORM })
    await expect.element(toggle).toHaveAttribute('aria-expanded', 'false')
    const controls = toggle.element().getAttribute('aria-controls') ?? ''
    expect(document.getElementById(controls)).not.toBeNull()

    await userEvent.click(toggle)
    await expect.element(toggle).toHaveAttribute('aria-expanded', 'true')
    await editable(CHILD_FORM)

    await userEvent.click(toggle)
    await expect.element(toggle).toHaveAttribute('aria-expanded', 'false')
    await expect
        .element(
            formOf(CHILD_FORM).getByRole('textbox', { name: 'Weight (kg)' })
        )
        .not.toBeInTheDocument()
})

test('formNote renders beside the heading and is read with it', async () => {
    const { callback: noted, values: notedFor } = recorded<VisitFormNoteFor>()
    const formNote = (form: VisitFormNoteFor) => {
        noted(form)
        return form.programStageId === CHILD_VISIT ? '5 months late' : ''
    }
    await renderVisit({ events: { [CHILD]: [savedChildVisit] } }, { formNote })
    await loaded()
    await addForm(/^Nutrition check/)
    const child = formOf(CHILD_FORM)
    await expect
        .element(child.getByRole('button', { name: CHILD_FORM, exact: true }))
        .toHaveAccessibleDescription('5 months late')
    expect(child.element()).not.toHaveAttribute('aria-describedby')
    expect(
        page.getByRole('heading', { level: 2, name: CHILD_FORM }).element()
            .textContent
    ).toBe(CHILD_FORM)
    const nutrition = formOf(NUTRITION_FORM)
    expect(
        nutrition
            .getByRole('button', { name: NUTRITION_FORM, exact: true })
            .element()
    ).not.toHaveAttribute('aria-describedby')
    expect(
        page.getByRole('heading', { level: 2, name: NUTRITION_FORM }).element()
            .nextElementSibling?.tagName
    ).toBe('BUTTON')
    expect(notedFor).toContainEqual({
        programId: CHILD,
        programStageId: CHILD_VISIT,
        eventId: savedChildVisit.event,
    })
})

test("formNote's eventId is absent until the form's event is stored, then the id it was saved under", async () => {
    const {
        callback: noted,
        values: notedFor,
        until: notes,
    } = recorded<VisitFormNoteFor>()
    const formNote = (form: VisitFormNoteFor) => {
        noted(form)
        return null
    }
    const { bodies } = await renderVisit({ events: {} }, { formNote })
    await loaded()
    await addForm(/^Nutrition check/)
    await weigh(NUTRITION_FORM, '20')
    expect(notedFor.at(-1)).toEqual({
        programId: expect.any(String),
        programStageId: NUTRITION_CHECK,
        eventId: undefined,
    })
    await userEvent.click(save())
    await expect.poll(() => bodies()).toHaveLength(1)
    const [{ events }] = bodies()
    await notes((values) => values.at(-1)?.eventId !== undefined)
    expect(notedFor.at(-1)).toEqual(
        expect.objectContaining({
            programStageId: NUTRITION_CHECK,
            eventId: events[0]?.event,
        })
    )
})

test('a long note wraps below the heading in a narrow visit, and nothing scrolls sideways', async () => {
    await page.viewport(360, 640)
    onTestFinished(() => page.viewport(1280, 720))
    await renderVisit(
        { events: {} },
        {
            formNote: () =>
                'Recorded as contact 4; contact 3 will be marked skipped',
        }
    )
    await loaded()
    await addForm(/^Child visit/)
    const toggle = formOf(CHILD_FORM).getByRole('button', {
        name: CHILD_FORM,
        exact: true,
    })
    await expect.element(toggle).toBeVisible()
    const title = toggle.getByText('Child visit').element()
    expect(title.getBoundingClientRect().width).toBeGreaterThan(40)
    const root = document.documentElement
    expect(root.scrollWidth).toBeLessThanOrEqual(root.clientWidth)
    const section = formOf(CHILD_FORM).element()
    expect(section.scrollWidth).toBeLessThanOrEqual(section.clientWidth)
})

test('no box or border wraps a form; a rule above its heading separates it', async () => {
    await renderVisit({ events: {} })
    await loaded()
    await addForm(/^Child visit/)
    const style = getComputedStyle(formOf(CHILD_FORM).element())
    expect(style.borderLeftWidth).toBe('0px')
    expect(style.borderRightWidth).toBe('0px')
    expect(style.borderBottomWidth).toBe('0px')
    expect(style.borderTopWidth).not.toBe('0px')
    expect(style.backgroundColor).toBe('rgba(0, 0, 0, 0)')
})

const Outlines = () => {
    const { outlines } = useVisitFormContext()
    return <output aria-label="Outlines">{outlines.size}</output>
}

test("the visit keeps each open form's outline, and drops a removed form's", async () => {
    await renderVisit(
        { events: {} },
        {
            children: (
                <>
                    <VisitFormDate />
                    <VisitFormForms />
                    <VisitFormAdd />
                    <Outlines />
                </>
            ),
        }
    )
    await loaded()
    await addForm(/^Child visit/)
    await addForm(/^Nutrition check/)
    const count = page.getByRole('status', { name: 'Outlines' })
    await expect.element(count).toHaveTextContent('2')
    await userEvent.click(
        page.getByRole('button', { name: `Remove ${NUTRITION_FORM}` })
    )
    await expect.element(count).toHaveTextContent('1')
})
