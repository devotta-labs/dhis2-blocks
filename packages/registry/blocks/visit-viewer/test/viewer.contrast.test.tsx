import { page } from 'vitest/browser'
import { roleColour } from '../../../test/roleColour'
import {
    ANC_FORM,
    ANC_VISIT,
    CHILD_FORM,
    formOf,
    loaded,
    renderViewer,
    stored,
} from './serve'

const colour = (element: Element) => getComputedStyle(element).color

describe('visit viewer with more contrast', () => {
    it('runs with more contrast', () => {
        expect(matchMedia('(prefers-contrast: more)').matches).toBe(true)
    })

    it("keeps the flags list's border, words and icons in their roles", async () => {
        await renderViewer([
            stored({ event: 'evAnc000001', stageId: ANC_VISIT, weight: '120' }),
        ])
        await loaded()
        const list = page.getByRole('region', { name: '2 to look at' })
        await expect.element(list).toBeVisible()
        expect(getComputedStyle(list.element()).borderTopColor).toBe(
            roleColour('warning-border')
        )
        const word = list.getByText('Warning:').first()
        expect(colour(word.element())).toBe(roleColour('warning'))
        const icon = list.element().querySelector('li [aria-hidden="true"]')
        expect(icon === null ? '' : colour(icon)).toBe(
            roleColour('warning-indicator')
        )
        const summaryWord = formOf(ANC_FORM).getByText('Warning:').first()
        expect(colour(summaryWord.element())).toBe(roleColour('warning'))
    })

    it("keeps an error list's border and words in their roles", async () => {
        await renderViewer([
            stored({ event: 'evAnc000001', stageId: ANC_VISIT, weight: '250' }),
        ])
        await loaded()
        const list = page.getByRole('region', { name: '4 to look at' })
        await expect.element(list).toBeVisible()
        expect(getComputedStyle(list.element()).borderTopColor).toBe(
            roleColour('destructive-border')
        )
        expect(colour(list.getByText('Error:').first().element())).toBe(
            roleColour('destructive')
        )
    })

    it('keeps the Completed mark in its role', async () => {
        await renderViewer([
            stored({
                event: 'evChild0001',
                weight: '12',
                status: 'COMPLETED',
                completedBy: 'anna',
            }),
        ])
        await loaded()
        const mark = formOf(CHILD_FORM).getByText('Completed', { exact: true })
        await expect.element(mark).toBeVisible()
        expect(colour(mark.element())).toBe(roleColour('success'))
        expect(colour(formOf(CHILD_FORM).getByText('by anna').element())).toBe(
            roleColour('muted-foreground')
        )
    })
})
