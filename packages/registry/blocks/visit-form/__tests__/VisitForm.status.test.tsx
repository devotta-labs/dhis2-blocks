import { page, userEvent } from 'vitest/browser'
import { liveRegion } from '../../../test/liveRegion'
import {
    CHILD_FORM,
    FOLLOW_UP_FORM,
    Part,
    parts,
    save,
    weigh,
    weight,
} from './parts'
import {
    addForm,
    editable,
    formOf,
    loaded,
    renderVisit,
    SCHEDULED,
} from './serve'

const NUTRITION_FORM = 'Nutrition check · Nutrition'

/** A Follow-up she had here today, already in DHIS2. */
const status = (text: string) => page.getByText(text, { exact: true })

/** Every non-empty text the polite region says from now on. */
const said = () => {
    const region = liveRegion()
    const texts: string[] = []
    new MutationObserver(() => {
        if (region.textContent) {
            texts.push(region.textContent)
        }
    }).observe(region, { childList: true, characterData: true, subtree: true })
    return texts
}

/** A text the status line can read. */
const isStatus = (text: string) =>
    /\bforms? · |^(no flags|\d+ flags?)( · |$)|(nothing missing|required left|to fix)$/.test(
        text
    )

/** The status lines on the page. */
const lines = () =>
    [...document.querySelectorAll('p')]
        .map(({ textContent }) => textContent ?? '')
        .filter(isStatus)

// Lets what the region is saying finish, so each test starts quiet.
afterEach(() => new Promise((resolve) => setTimeout(resolve, 400)))

test('counts the forms, their rule flags and the required fields still empty', async () => {
    await renderVisit(
        { sectionRules: true },
        { addEventId: SCHEDULED, children: parts(null) }
    )
    await loaded()
    await addForm(/^Child visit/)
    await addForm(/^Nutrition check/)
    await expect
        .element(status('3 forms · no flags · 3 required left'))
        .toBeVisible()

    // Over 100 kg is flagged.
    await weigh(FOLLOW_UP_FORM, '150')
    await weigh(CHILD_FORM, '150')
    await expect
        .element(status('3 forms · 2 flags · 1 required left'))
        .toBeVisible()

    await weigh(NUTRITION_FORM, '20')
    await expect
        .element(status('3 forms · 2 flags · nothing missing'))
        .toBeVisible()
})

test('one flag and one field are said in the singular', async () => {
    await renderVisit({ sectionRules: true }, { children: parts(null) })
    await loaded()
    await addForm(/^Child visit/)
    await expect.element(status('1 required left')).toBeVisible()

    await weigh(CHILD_FORM, '150')
    await expect.element(status('1 flag')).toBeVisible()
})

test('with no form there is no line', async () => {
    await renderVisit({ events: {} }, { children: parts(null) })
    await loaded()
    await expect
        .element(page.getByRole('button', { name: 'Add a form' }))
        .toBeVisible()
    expect(lines()).toEqual([])
})

test('one form leaves out the form count, and with nothing to say there is no line', async () => {
    await renderVisit({ sectionRules: true }, { children: parts(null) })
    await loaded()
    await addForm(/^Child visit/)
    await expect.element(status('1 required left')).toBeVisible()
    expect(lines()).toEqual(['1 required left'])

    await weigh(CHILD_FORM, '20')
    await expect.element(status('1 required left')).not.toBeInTheDocument()
    expect(lines()).toEqual([])
})

test('typing announces nothing', async () => {
    const texts = said()
    await renderVisit({ sectionRules: true }, { children: parts(null) })
    await loaded()
    await addForm(/^Child visit/)
    await weigh(CHILD_FORM, '150')
    await expect.element(status('1 flag')).toBeVisible()
    expect(texts.filter(isStatus)).toEqual([])
})

test('after a held-back Save it says how many fields to fix, and announces only that attempt', async () => {
    const texts = said()
    await renderVisit({ sectionRules: true }, { children: parts(null) })
    await loaded()
    await addForm(/^Child visit/)
    await editable(CHILD_FORM)
    await userEvent.click(save())

    await expect.element(status('1 to fix')).toBeVisible()
    await expect.element(weight(CHILD_FORM)).toHaveFocus()
    await expect.poll(() => texts.filter(isStatus)).toEqual(['1 to fix'])

    // An edit changes the line, and says nothing.
    await userEvent.keyboard('150{Tab}')
    await expect.element(status('1 flag · 1 to fix')).toBeVisible()
    await new Promise((resolve) => setTimeout(resolve, 400))
    expect(texts.filter(isStatus)).toEqual(['1 to fix'])
})

test('a Save held back by a part, with no field to fix, says something is to fix', async () => {
    const texts = said()
    await renderVisit({}, { children: parts(<Part required />) })
    await loaded()
    await addForm(/^Child visit/)
    await weigh(CHILD_FORM, '15')
    await expect.poll(lines).toEqual([])
    await userEvent.click(save())

    await expect
        .element(page.getByRole('textbox', { name: 'Next visit' }))
        .toHaveFocus()
    await expect.element(status('something to fix')).toBeVisible()
    await expect
        .poll(() => texts.filter(isStatus))
        .toEqual(['something to fix'])
})

test('removing the form that held the Save back returns the line to its counts', async () => {
    await renderVisit({}, { children: parts(null) })
    await loaded()
    await addForm(/^Nutrition check/)
    await weigh(NUTRITION_FORM, '20')
    await addForm(/^Child visit/)
    await editable(CHILD_FORM)
    await userEvent.click(save())
    await expect.element(status('2 forms · no flags · 1 to fix')).toBeVisible()

    await userEvent.click(
        page.getByRole('button', { name: `Remove ${CHILD_FORM}` })
    )
    await expect.poll(lines).toEqual([])
})

test('a field held back above a first section the rules hide is counted to fix', async () => {
    // Without a visit date, a new form shows its own date field, above its first section.
    await renderVisit(
        { remarksFirstHidden: true, events: {} },
        { children: parts(null), date: '' }
    )
    await loaded()
    await addForm(/^Follow-up/)
    await weigh(FOLLOW_UP_FORM, '12')
    const reportDate = formOf(FOLLOW_UP_FORM).getByRole('textbox', {
        name: 'Report date',
    })
    await expect.element(reportDate).not.toHaveAttribute('readonly')
    await expect
        .element(
            formOf(FOLLOW_UP_FORM).getByRole('heading', {
                name: 'Remarks',
                exact: true,
            })
        )
        .not.toBeInTheDocument()
    await userEvent.fill(reportDate, '')
    await userEvent.keyboard('{Tab}')
    await userEvent.click(save())

    await expect.element(status('1 to fix')).toBeVisible()
})
