import { page } from 'vitest/browser'
import { loaded, renderVisit } from './serve'

// Runs with the system asking for reduced motion (the browser-motion project).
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
