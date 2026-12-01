import { page, userEvent } from 'vitest/browser'
import {
    ANC_FORM,
    ANC_VISIT,
    booking,
    CHILD_FORM,
    formOf,
    loaded,
    renderViewer,
    stored,
    summarised,
} from './serve'

const heading = () =>
    page.getByRole('button', { name: 'Visit on Nov 16, 2026' })

const line = () =>
    document.querySelector('[data-slot="visit-viewer-closed-line"]')
        ?.textContent

const visit = [
    stored({
        event: 'evChild0001',
        weight: '12',
        status: 'COMPLETED',
        completedBy: 'nurse',
    }),
    stored({
        event: 'evAnc000001',
        stageId: ANC_VISIT,
        weight: '120',
        status: 'COMPLETED',
        completedBy: 'nurse',
    }),
    booking('evNext00001', '2026-12-14', '2026-11-16'),
]

test('has no button in its heading unless it is collapsible', async () => {
    await renderViewer(visit)
    await loaded()
    expect(heading().all()).toEqual([])
    expect(line()).toBeUndefined()
})

test('opens by default, and closes to a line that says the visit', async () => {
    await renderViewer(visit, { collapsible: true })
    await loaded()
    await summarised(ANC_FORM, 'Note')
    await expect.element(heading()).toHaveAttribute('aria-expanded', 'true')
    expect(line()).toBeUndefined()
    await userEvent.click(heading())
    await expect.element(heading()).toHaveAttribute('aria-expanded', 'false')
    expect(line()).toBe(
        'Child visit, ANC visit·2 to look at·Completed·Next visit Dec 14, 2026'
    )
    expect(formOf(CHILD_FORM).all()).toEqual([])
    expect(page.getByRole('region', { name: 'Next visits' }).all()).toEqual([])
    expect(page.getByRole('region', { name: '2 to look at' }).all()).toEqual([])
    await userEvent.click(heading())
    await expect.element(formOf(CHILD_FORM)).toBeVisible()
    await expect
        .element(page.getByRole('region', { name: '2 to look at' }))
        .toBeVisible()
})

test('counts the flags while it starts closed, and says nothing of what is not so', async () => {
    await renderViewer(
        [stored({ event: 'evAnc000001', stageId: ANC_VISIT, weight: '120' })],
        { collapsible: true, defaultOpen: false }
    )
    await loaded()
    await expect.poll(line).toBe('ANC visit·2 to look at')
})

test('says an empty visit is empty on its line', async () => {
    await renderViewer([], { collapsible: true, defaultOpen: false })
    await loaded()
    expect(line()).toBe('Nothing recorded on this date')
    expect(heading().element().hasAttribute('aria-controls')).toBe(false)
})

test('is open as its host says, and tells the host of a press', async () => {
    const asked: boolean[] = []
    await renderViewer(visit, {
        collapsible: true,
        open: false,
        onOpenChange: (open) => asked.push(open),
    })
    await loaded()
    await userEvent.click(heading())
    expect(asked).toEqual([true])
    await expect.element(heading()).toHaveAttribute('aria-expanded', 'false')
})
