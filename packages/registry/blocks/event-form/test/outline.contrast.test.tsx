import { page } from 'vitest/browser'
import { roleColour } from '../../../test/roleColour'
import { EventFormFields } from '../ui/EventFormFields'
import { EventFormOutline } from '../ui/EventFormOutline'
import { editable, renderForm } from './serve'

describe('the outline with more contrast', () => {
    it('keeps its links, counts, hidden line and current bar in their roles', async () => {
        await renderForm(
            {},
            {
                children: (
                    <>
                        <EventFormOutline />
                        <EventFormFields />
                    </>
                ),
            }
        )
        await editable()
        const current = page.getByRole('link', { name: 'Measurements 1 left' })
        await expect
            .element(current)
            .toHaveAttribute('aria-current', 'location')
        const colour = (element: Element) => getComputedStyle(element).color
        expect(colour(current.element())).toBe(roleColour('foreground'))
        expect(colour(page.getByText('1 left').element())).toBe(
            roleColour('foreground')
        )
        expect(
            colour(page.getByText('Follow-up hidden by rules').element())
        ).toBe(roleColour('muted-foreground'))
        expect(
            getComputedStyle(current.element(), '::before').backgroundColor
        ).toBe(roleColour('primary'))
    })
})
