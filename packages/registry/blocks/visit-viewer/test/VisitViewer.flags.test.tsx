import { page } from 'vitest/browser'
import { roleColour } from '../../../test/roleColour'
import {
    ANC_FORM,
    ANC_VISIT,
    CHILD_FORM,
    formOf,
    loaded,
    renderViewer,
    rowsOf,
    stored,
    summarised,
} from './serve'

const heavyAnc = stored({
    event: 'evAnc000001',
    stageId: ANC_VISIT,
    weight: '120',
})

const listOf = (name: string | RegExp) =>
    page.getByRole('region', { name, exact: true })

const linesOf = (name: string | RegExp) =>
    [...listOf(name).element().querySelectorAll('li')].map(
        (line) => line.textContent
    )

test('marks a flagged answer and gives a flagged field with no answer a row of its messages', async () => {
    await renderViewer([heavyAnc])
    await loaded()
    await summarised(ANC_FORM, 'Note')
    expect(rowsOf(ANC_FORM)).toEqual([
        ['Weight (kg)', '120Warning: Heavy for her age'],
        ['Note', 'Warning: Say why she is heavy'],
    ])
    const weight = formOf(ANC_FORM)
        .element()
        .querySelector('[data-slot="event-form-summary"] dl > div dd')
    expect(weight?.querySelector('svg')).not.toBeNull()
})

test('leaves out what speaks to completing', async () => {
    await renderViewer([heavyAnc])
    await loaded()
    await summarised(ANC_FORM, 'Note')
    const text = document.body.textContent ?? ''
    expect(text).not.toContain('Check the scale before completing')
    expect(text).not.toContain('A note is needed before completing')
})

test("lists the form's own messages above its sections and in the visit's list", async () => {
    await renderViewer([
        stored({ event: 'evAnc000001', stageId: ANC_VISIT, weight: '250' }),
    ])
    await loaded()
    await summarised(ANC_FORM, 'Note')
    const summary = formOf(ANC_FORM)
        .element()
        .querySelector('[data-slot="event-form-summary"]')
    const first = summary?.firstElementChild
    expect(first?.textContent).toBe('Warning: Refer her today')
    expect(first?.querySelector('dl')).toBeNull()
    await expect
        .element(listOf('4 to look at'))
        .toHaveTextContent('Refer her today · ANC visit')
})

test('counts the flags across the forms, in page order, each with its form', async () => {
    await renderViewer([
        stored({ event: 'evChild0001', weight: '150', note: 'Big baby' }),
        heavyAnc,
    ])
    await loaded()
    await expect.element(listOf('3 to look at')).toBeVisible()
    expect(linesOf('3 to look at')).toEqual([
        'Warning: Weight (kg) 150: Heavy for her age · Child visit',
        'Warning: Weight (kg) 120: Heavy for her age · ANC visit',
        'Warning: Note: Say why she is heavy · ANC visit',
    ])
    expect(listOf('3 to look at').element().querySelector('h3, h4')).toBeNull()
})

test('lists the flags when React mounts each effect twice', async () => {
    await renderViewer([heavyAnc], {}, { strict: true })
    await loaded()
    await expect.element(listOf('2 to look at')).toBeVisible()
})

test('has no list when nothing is flagged', async () => {
    await renderViewer([stored({ event: 'evChild0001', weight: '12' })])
    await loaded()
    await summarised(CHILD_FORM, 'Weight (kg)')
    expect(listOf(/to look at$/).all()).toEqual([])
    expect(
        document.querySelector('[data-slot="event-form-summary-flags"]')
    ).toBeNull()
})

const borders = (name: string) => {
    const style = getComputedStyle(listOf(name).element())
    return (['Top', 'Right', 'Bottom', 'Left'] as const).map((side) => [
        style[`border${side}Style`],
        style[`border${side}Width`],
        style[`border${side}Color`],
    ])
}

test('borders the whole list in the warning colour', async () => {
    await renderViewer([heavyAnc])
    await loaded()
    await expect.element(listOf('2 to look at')).toBeVisible()
    const [top, ...rest] = borders('2 to look at')
    expect(top).toEqual(['solid', top?.[1], roleColour('warning-border')])
    expect(rest).toEqual([top, top, top])
})

test('borders the whole list in the error colour once any flag is an error', async () => {
    await renderViewer([
        stored({ event: 'evAnc000001', stageId: ANC_VISIT, weight: '250' }),
    ])
    await loaded()
    await expect.element(listOf('4 to look at')).toBeVisible()
    expect(linesOf('4 to look at')).toContain(
        'Error: Weight (kg) 250: Weigh her again · ANC visit'
    )
    const [top, ...rest] = borders('4 to look at')
    expect(top).toEqual(['solid', top?.[1], roleColour('destructive-border')])
    expect(rest).toEqual([top, top, top])
})
