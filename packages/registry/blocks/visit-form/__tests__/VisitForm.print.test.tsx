import { page, userEvent } from 'vitest/browser'
import { VisitFormPrint } from '../ui/VisitFormPrint'
import { CHILD_FORM, parts } from './parts'
import {
    addForm,
    CHILD,
    editable,
    formOf,
    loaded,
    renderVisit,
    savedChildVisit,
} from './serve'

const NUTRITION_FORM = 'Nutrition check · Nutrition'

afterEach(() => {
    vi.restoreAllMocks()
})

/** What the page holds at each call to `window.print`. */
const printed = () => {
    const calls: { forms: number; summaries: string[]; hidden: number }[] = []
    vi.spyOn(window, 'print').mockImplementation(() => {
        const forms = [...document.querySelectorAll('section[aria-labelledby]')]
        calls.push({
            forms: forms.length,
            summaries: forms.flatMap((form) => {
                const summary = form.querySelector(
                    '[data-slot="event-form-summary"]'
                )
                return summary === null ? [] : [summary.textContent ?? '']
            }),
            hidden: forms.filter((form) =>
                form.querySelector('[id$="-body"][hidden]')
            ).length,
        })
    })
    return calls
}

const summaryOf = (form: string) =>
    formOf(form).element().querySelector('[data-slot="event-form-summary"]')

const trigger = () => page.getByRole('button', { name: /^(Print|Preparing…)$/ })

const choose = async (item: string) => {
    await userEvent.click(page.getByRole('button', { name: 'Print' }))
    await userEvent.click(page.getByRole('menuitem', { name: item }))
}

/** Her Child visit saved today, folded, and a new Nutrition check. */
const twoForms = async () => {
    await renderVisit(
        { events: { [CHILD]: [savedChildVisit] } },
        { children: parts(<VisitFormPrint />) }
    )
    await loaded()
    await expect
        .element(page.getByRole('button', { name: `Edit ${CHILD_FORM}` }))
        .toBeVisible()
    await addForm(/^Nutrition check/)
    await editable(NUTRITION_FORM)
}

test('the Print menu offers what was recorded and blank forms', async () => {
    printed()
    await renderVisit({}, { children: parts(<VisitFormPrint />) })
    await loaded()
    await userEvent.click(page.getByRole('button', { name: 'Print' }))
    await expect
        .element(page.getByRole('menuitem', { name: 'What was recorded' }))
        .toBeVisible()
    await expect
        .element(page.getByRole('menuitem', { name: 'Blank forms' }))
        .toBeVisible()
})

test('a record opens every form and prints once each has loaded, then reads Preparing… until printed', async () => {
    const calls = printed()
    await twoForms()
    await choose('What was recorded')

    await expect.poll(() => calls.length).toBe(1)
    const [call] = calls
    expect(call?.forms).toBe(2)
    // Every form, the folded saved one included, as its summary, its body not hidden.
    expect(call?.summaries).toHaveLength(2)
    expect(call?.hidden).toBe(0)
    expect(call?.summaries[0]).toContain('12')
    await expect.element(trigger()).toHaveAccessibleName('Preparing…')
    // Disabled, and still reached by the keyboard.
    await expect.element(trigger()).toHaveAttribute('aria-disabled', 'true')
    expect(trigger().element().hasAttribute('disabled')).toBe(false)
    // The saved form stays open.
    expect(
        page.getByRole('button', { name: `Edit ${CHILD_FORM}` }).query()
    ).toBeNull()
    await new Promise((resolve) => setTimeout(resolve, 200))
    expect(calls).toHaveLength(1)

    window.dispatchEvent(new Event('afterprint'))
    await expect.element(trigger()).toHaveAccessibleName('Print')
})

test('blank forms print room to write in place of answers, until printed', async () => {
    const calls = printed()
    await twoForms()
    await choose('Blank forms')

    await expect.poll(() => calls.length).toBe(1)
    const [child] = calls[0]?.summaries ?? []
    expect(child).toContain('Weight (kg)')
    expect(child).toContain('Required')
    expect(child).not.toContain('12')

    window.dispatchEvent(new Event('afterprint'))
    await expect.element(trigger()).toHaveAccessibleName('Print')
    await expect
        .poll(() => summaryOf(CHILD_FORM)?.textContent ?? '')
        .toContain('12')
    expect(summaryOf(CHILD_FORM)?.textContent).not.toContain('Required')
    expect(calls).toHaveLength(1)
})
