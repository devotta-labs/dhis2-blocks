import { userEvent } from 'vitest/browser'
import { CHILD_FORM, save, weigh } from '../../visit-form/__tests__/parts'
import {
    bodyOf,
    loaded,
    NUTRITION,
    NUTRITION_CHECK,
} from '../../visit-form/__tests__/serve'
import {
    inStage,
    NUTRITION_HERE,
    oldCheck,
    recordChildVisit,
    row,
    visit,
} from './visit'

test('a booking id her record already holds is not sent for a new booking', async () => {
    const later = { keep: (_data: Parameters<typeof bodyOf>[0]) => {} }
    const { bodies, setEvents } = await visit(undefined, {
        ...NUTRITION_HERE,
        refuse: [
            (data) => {
                later.keep(data)
                return undefined
            },
        ],
    })
    // DHIS2 keeps the booking, and by the next save it has been attended: the row suggests again.
    later.keep = (data) => {
        for (const sent of bodyOf(data).events) {
            if (sent.programStage === NUTRITION_CHECK) {
                setEvents(NUTRITION, [
                    oldCheck,
                    {
                        ...oldCheck,
                        event: sent.event,
                        occurredAt: `${sent.scheduledAt}T00:00:00.000`,
                    },
                ])
            }
        }
    }
    await loaded()
    await recordChildVisit()
    await userEvent.click(save())
    await expect.poll(() => bodies()).toHaveLength(1)
    await expect.element(row('Nutrition')).toHaveTextContent('Suggested')

    await weigh(CHILD_FORM, '16')
    await userEvent.click(save())
    await expect.poll(() => bodies()).toHaveLength(2)
    const [first] = inStage(bodies()[0], NUTRITION_CHECK)
    const [second] = inStage(bodies()[1], NUTRITION_CHECK)
    expect(second?.event).toBeTruthy()
    expect(second?.event).not.toBe(first?.event)
})
