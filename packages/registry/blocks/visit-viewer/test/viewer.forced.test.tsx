import { page } from 'vitest/browser'
import {
    ANC_VISIT,
    CHILD_FORM,
    formOf,
    loaded,
    renderViewer,
    stored,
} from './serve'

describe('visit viewer in forced colours', () => {
    it('runs with forced colours active', () => {
        expect(matchMedia('(forced-colors: active)').matches).toBe(true)
    })

    it('keeps the whole border of the flags list, and says each flag in words', async () => {
        await renderViewer([
            stored({ event: 'evAnc000001', stageId: ANC_VISIT, weight: '250' }),
        ])
        await loaded()
        const list = page.getByRole('region', { name: '4 to look at' })
        await expect.element(list).toBeVisible()
        const style = getComputedStyle(list.element())
        for (const side of ['Top', 'Right', 'Bottom', 'Left'] as const) {
            expect(style[`border${side}Style`]).toBe('solid')
            expect(style[`border${side}Color`]).not.toBe(style.backgroundColor)
        }
        await expect.element(list.getByText('Error:').first()).toBeVisible()
        await expect.element(list.getByText('Warning:').first()).toBeVisible()
    })

    it('draws the Completed mark in the text colour, beside its word', async () => {
        await renderViewer([
            stored({
                event: 'evChild0001',
                weight: '12',
                status: 'COMPLETED',
            }),
        ])
        await loaded()
        const mark = formOf(CHILD_FORM).getByText('Completed', { exact: true })
        await expect.element(mark).toBeVisible()
        const path = mark.element().querySelector('svg path')
        expect(path).not.toBeNull()
        const { color } = getComputedStyle(mark.element())
        expect(path === null ? '' : getComputedStyle(path).fill).toBe(color)
        expect(color).not.toBe(getComputedStyle(document.body).backgroundColor)
    })
})
