import { renderDue, event, record } from './serve'

// Runs with the system asking for reduced motion (the browser-motion project).
test('name skeletons do not pulse for reduced motion', async () => {
    const screen = await renderDue(
        { record: record(event('e4', 's4', '2026-12-09')) },
        () => new Promise(() => {})
    )
    const placeholders = screen.container.querySelectorAll(
        '[data-slot="skeleton"]'
    )
    expect(placeholders.length).toBeGreaterThan(0)
    for (const placeholder of placeholders) {
        expect(getComputedStyle(placeholder).animationName).toBe('none')
    }
})
