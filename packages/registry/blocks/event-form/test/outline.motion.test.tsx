import { page, userEvent } from 'vitest/browser'
import { EventFormFields } from '../ui/EventFormFields'
import { EventFormOutline } from '../ui/EventFormOutline'
import { editable, renderForm } from './serve'

// Runs with the system asking for reduced motion (the browser-motion project).
test('a jump scrolls at once for reduced motion', async () => {
    const scroll = vi.spyOn(Element.prototype, 'scrollIntoView')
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
    await userEvent.click(page.getByRole('link', { name: 'Assessment' }))
    await expect
        .element(page.getByRole('heading', { name: 'Assessment' }))
        .toHaveFocus()
    expect(scroll).toHaveBeenCalledWith({ behavior: 'instant', block: 'start' })
    scroll.mockRestore()
})
