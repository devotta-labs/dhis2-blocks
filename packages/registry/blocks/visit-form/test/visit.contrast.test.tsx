import { page, userEvent } from 'vitest/browser'
import { roleColour } from '../../../test/roleColour'
import { VisitFormForms } from '../ui/VisitFormForms'
import { VisitFormOutline } from '../ui/VisitFormOutline'
import {
    addForm,
    editable,
    loaded,
    openAdd,
    renderVisit,
    SCHEDULED,
} from './serve'

describe('visit form with more contrast', () => {
    it('runs with more contrast', () => {
        expect(matchMedia('(prefers-contrast: more)').matches).toBe(true)
    })

    it('keeps the programme and the way to a form in their roles', async () => {
        await renderVisit()
        await loaded()
        const colour = (element: Element) => getComputedStyle(element).color
        await openAdd()
        const programme = page.getByRole('group', { name: 'Child health' })
        const form = programme.getByRole('option', { name: 'Follow-up' })
        await expect.element(form).toBeVisible()
        expect(colour(form.element())).toBe(roleColour('foreground'))
        expect(
            colour(
                programme.getByText('Child health', { exact: true }).element()
            )
        ).toBe(roleColour('muted-foreground'))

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

    it("keeps the outline's links, badges, hidden line and current bar in their roles", async () => {
        await renderVisit(
            { sectionRules: true },
            {
                addEventId: SCHEDULED,
                children: (
                    <>
                        <VisitFormOutline
                            after={[
                                {
                                    id: 'next',
                                    label: 'Next visits',
                                    targetId: 'host-next',
                                    badge: '2 due',
                                },
                            ]}
                        />
                        <VisitFormForms />
                        <h2 id="host-next">Next visits</h2>
                    </>
                ),
            }
        )
        const nav = page.getByRole('navigation', { name: 'This visit' })
        const current = nav.getByRole('link', {
            name: 'Measurements',
            exact: true,
        })
        await expect
            .element(current)
            .toHaveAttribute('aria-current', 'location')
        await expect.element(nav.getByText('2 due')).toBeVisible()
        const colour = (element: Element) => getComputedStyle(element).color
        expect(colour(current.element())).toBe(roleColour('foreground'))
        expect(colour(nav.getByText('2 due').element())).toBe(
            roleColour('foreground')
        )
        expect(colour(nav.getByText('Remarks hidden by rules').element())).toBe(
            roleColour('muted-foreground')
        )
        expect(
            getComputedStyle(current.element(), '::before').backgroundColor
        ).toBe(roleColour('primary'))
    })
})
