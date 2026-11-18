import { page, userEvent } from 'vitest/browser'
import { EventFormFields } from '../ui/EventFormFields'
import { EventFormOutline } from '../ui/EventFormOutline'
import { editable, renderForm } from './serve'

const open = async () => {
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
}

describe('the outline in forced colours', () => {
    it('keeps the current section bar visible', async () => {
        await open()
        const current = page.getByRole('link', { name: 'Measurements 1 left' })
        await expect
            .element(current)
            .toHaveAttribute('aria-current', 'location')
        const element = current.element()
        expect(getComputedStyle(element, '::before').backgroundColor).toBe(
            getComputedStyle(element).color
        )
    })

    it('outlines the focused link', async () => {
        await open()
        const patient = page.getByRole('link', { name: 'Patient' }).element()
        // From the first link, on by the keyboard.
        page.getByRole('link', { name: 'Measurements 1 left' })
            .element()
            // SAFETY: a link is an HTML element.
            .focus()
        await userEvent.keyboard('{Tab}')
        await expect.poll(() => document.activeElement).toBe(patient)
        expect(getComputedStyle(patient).outlineStyle).toBe('solid')
    })
})
