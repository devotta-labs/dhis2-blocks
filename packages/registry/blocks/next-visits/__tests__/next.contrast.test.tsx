import { page, userEvent } from 'vitest/browser'
import { roleColour } from '../../../test/roleColour'
import { save } from '../../visit-form/__tests__/parts'
import { CHILD_ENROLMENT, loaded } from '../../visit-form/__tests__/serve'
import { CLOSING } from './schedule'
import { pick, row, visit } from './visit'

const colour = (element: Element) => getComputedStyle(element).color

describe('next visits with more contrast', () => {
    it('runs with more contrast', () => {
        expect(matchMedia('(prefers-contrast: more)').matches).toBe(true)
    })

    it('writes the Close hint in the muted role', async () => {
        await visit(CLOSING)
        await loaded()
        const hint = row('Child health').getByText(
            'Any bookings left open in it are marked skipped.'
        )
        await expect.element(hint).toBeVisible()
        expect(colour(hint.element())).toBe(roleColour('muted-foreground'))
    })

    it('writes the held-back date message in the muted role after an error-coloured word', async () => {
        await visit()
        await loaded()
        await pick('Child health', '2026-11-10')
        await userEvent.click(page.getByRole('button', { name: 'Save' }))
        const message = row('Child health').getByText(
            'Pick a day after the visit.'
        )
        await expect.element(message).toBeVisible()
        expect(colour(message.element())).toBe(roleColour('muted-foreground'))
        const word = row('Child health').getByText('Error:')
        expect(colour(word.element())).toBe(roleColour('destructive-indicator'))
    })

    it("writes a refused import's error under a row with no date in the destructive role", async () => {
        const { imports } = await visit(CLOSING, {
            refuse: [
                () => ({
                    status: 'ERROR',
                    validationReport: {
                        errorReports: [
                            {
                                errorCode: 'E1000',
                                message: 'The enrolment cannot be closed',
                                trackerType: 'ENROLLMENT',
                                uid: CHILD_ENROLMENT,
                            },
                        ],
                    },
                }),
            ],
        })
        await loaded()
        await userEvent.click(
            row('Child health').getByRole('checkbox', {
                name: 'Close Child health',
            })
        )
        await userEvent.click(save())
        await expect.poll(() => imports()).toHaveLength(1)
        const message = row('Child health').getByText(
            'The enrolment cannot be closed'
        )
        await expect.element(message).toBeVisible()
        expect(colour(message.element())).toBe(roleColour('destructive'))
    })
})
