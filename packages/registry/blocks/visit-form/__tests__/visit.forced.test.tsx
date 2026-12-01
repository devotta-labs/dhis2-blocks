import { page, userEvent } from 'vitest/browser'
import { VisitFormForms } from '../ui/VisitFormForms'
import { VisitFormOutline } from '../ui/VisitFormOutline'
import {
    addForm,
    editable,
    formOf,
    loaded,
    renderVisit,
    SCHEDULED,
} from './serve'

describe('visit form in forced colours', () => {
    it('runs with forced colours active', () => {
        expect(matchMedia('(forced-colors: active)').matches).toBe(true)
    })

    it('outlines the focused button and says the result in words', async () => {
        await renderVisit()
        await loaded()
        await addForm(/^Nutrition check/)
        const heading = 'Nutrition check · Nutrition'
        await editable(heading)
        await userEvent.click(
            formOf(heading).getByRole('textbox', { name: 'Weight (kg)' })
        )
        await userEvent.keyboard('20{Tab}')
        // By the keyboard, from Complete back to Save.
        const save = page.getByRole('button', { name: 'Save' })
        page.getByRole('button', { name: 'Complete' }).element().focus()
        await userEvent.tab({ shift: true })
        await expect.poll(() => document.activeElement).toBe(save.element())
        expect(getComputedStyle(save.element()).outlineStyle).toBe('solid')
        await userEvent.keyboard('{Enter}')
        await expect
            .element(page.getByText('Saved', { exact: true }))
            .toBeVisible()
    })

    it("outlines a form's focused heading and keeps the rule above it", async () => {
        await renderVisit()
        await loaded()
        await addForm(/^Nutrition check/)
        const heading = 'Nutrition check · Nutrition'
        const toggle = formOf(heading).getByRole('button', {
            name: heading,
            exact: true,
        })
        await expect.poll(() => document.activeElement).toBe(toggle.element())
        await userEvent.tab()
        await userEvent.tab({ shift: true })
        expect(getComputedStyle(toggle.element()).outlineStyle).toBe('solid')
        const rule = getComputedStyle(formOf(heading).element())
        expect(rule.borderTopStyle).toBe('solid')
        expect(rule.borderTopColor).not.toBe(rule.backgroundColor)
    })

    it("keeps the outline's current bar visible and outlines its focused link", async () => {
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
        // Its heading is above the line a third of the way down.
        const current = nav.getByRole('link', {
            name: 'Measurements',
            exact: true,
        })
        await expect
            .element(current)
            .toHaveAttribute('aria-current', 'location')
        const element = current.element()
        expect(getComputedStyle(element, '::before').backgroundColor).toBe(
            getComputedStyle(element).color
        )
        // From the form's link, on by the keyboard.
        nav.getByRole('link', { name: 'Follow-up · Child health' })
            .element()
            .focus()
        await userEvent.keyboard('{Tab}')
        await expect.poll(() => document.activeElement).toBe(element)
        expect(getComputedStyle(element).outlineStyle).toBe('solid')
    })
})
