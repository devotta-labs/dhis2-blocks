import React from 'react'
import { page } from 'vitest/browser'
import { render } from 'vitest-browser-react'
import { roleColour } from '../../../test/roleColour'
import { DUE_TONE } from '../ui/DueAndMissedList'

const ROLES = [
    ['late', 'warning'],
    ['missed', 'destructive'],
] as const

describe('due and missed badges with more contrast', () => {
    it.each(ROLES)(
        'writes a %s badge in its strong colour on its fill',
        async (tone, role) => {
            await render(
                <span data-testid="mark" className={DUE_TONE[tone]}>
                    Late
                </span>
            )
            const { backgroundColor, color } = getComputedStyle(
                page.getByTestId('mark').element()
            )
            expect({ backgroundColor, color }).toEqual({
                backgroundColor: roleColour(`${role}-fill`),
                color: roleColour(`${role}-strong`),
            })
        }
    )
})
