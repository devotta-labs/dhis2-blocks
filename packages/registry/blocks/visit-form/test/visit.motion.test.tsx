import { page, userEvent } from 'vitest/browser'
import { loadRuleEngine, preloadRuleEngine } from '@/components/program-rules'
import { VisitFormForms } from '../ui/VisitFormForms'
import { VisitFormOutline } from '../ui/VisitFormOutline'
import { loaded, renderVisit, SCHEDULED } from './serve'

beforeAll(async () => {
    preloadRuleEngine()
    await loadRuleEngine()
})

test('the visit loading does not pulse for reduced motion', async () => {
    const { release } = await renderVisit({ hold: true })
    const loading = page
        .getByRole('status')
        .filter({ hasText: 'Loading the visit' })
    await expect.element(loading).toBeVisible()
    const placeholders = loading
        .element()
        .querySelectorAll('[data-slot="skeleton"]')
    expect(placeholders.length).toBeGreaterThan(0)
    for (const placeholder of placeholders) {
        expect(getComputedStyle(placeholder).animationName).toBe('none')
    }
    release()
    await loaded()
})

test("an outline's jump scrolls at once for reduced motion", async () => {
    const scroll = vi.spyOn(Element.prototype, 'scrollIntoView')
    onTestFinished(() => scroll.mockRestore())
    await renderVisit(
        {},
        {
            addEventId: SCHEDULED,
            children: (
                <>
                    <VisitFormOutline />
                    <VisitFormForms />
                </>
            ),
        }
    )
    const nav = page.getByRole('navigation', { name: 'This visit' })
    await userEvent.click(
        nav.getByRole('link', { name: 'Measurements', exact: true })
    )
    await expect
        .element(page.getByRole('heading', { name: 'Measurements' }))
        .toHaveFocus()
    expect(scroll).toHaveBeenLastCalledWith({
        behavior: 'instant',
        block: 'start',
    })
})
