import { page, userEvent } from 'vitest/browser'
import { roleColour } from '../../../test/roleColour'
import { addForm, editable, loaded, renderVisit } from './serve'

describe('visit form with more contrast', () => {
    it('runs with more contrast', () => {
        expect(matchMedia('(prefers-contrast: more)').matches).toBe(true)
    })

    it('keeps the programme and the way to a form in their roles', async () => {
        await renderVisit()
        await loaded()
        const colour = (element: Element) => getComputedStyle(element).color
        const programme = page
            .getByRole('button', { name: 'Follow-up Child health' })
            .getByText('Child health')
        expect(colour(programme.element())).toBe(roleColour('muted-foreground'))

        await addForm(/^Nutrition check/)
        await editable('Nutrition check · Nutrition')
        await userEvent.click(page.getByRole('button', { name: 'Save' }))
        const toForm = page.getByRole('alert').getByRole('button', {
            name: 'Nutrition check · Nutrition',
            exact: true,
        })
        await expect.element(toForm).toBeVisible()
        expect(colour(toForm.element())).toBe(roleColour('primary'))
    })
})
