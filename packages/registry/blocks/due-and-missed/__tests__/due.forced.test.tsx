import React from 'react'
import { page } from 'vitest/browser'
import { render } from 'vitest-browser-react'
import { Badge } from '@/components/dhis2/ui/badge'
import { DUE_TONE } from '../ui/DueAndMissedList'

describe('due and missed badges in forced colours', () => {
    it.each(['late', 'missed'] as const)(
        'a %s badge keeps a visible border apart from the canvas',
        async (tone) => {
            await render(
                <>
                    <Badge data-testid="badge" className={DUE_TONE[tone]}>
                        Missed
                    </Badge>
                    <span data-testid="canvas" className="bg-[Canvas]" />
                </>
            )
            const badge = getComputedStyle(page.getByTestId('badge').element())
            const canvas = getComputedStyle(
                page.getByTestId('canvas').element()
            ).backgroundColor
            expect(badge.borderTopWidth).not.toBe('0px')
            expect(badge.borderTopStyle).not.toBe('none')
            expect(badge.borderTopColor).not.toBe(canvas)
        }
    )
})
