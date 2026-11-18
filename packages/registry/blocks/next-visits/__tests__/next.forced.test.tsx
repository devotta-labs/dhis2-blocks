import { loaded } from '../../visit-form/__tests__/serve'
import { CHILD } from '../../visit-form/__tests__/serve'
import { CLOSING, SCHEDULE } from './schedule'
import { row, visit } from './visit'

/** What `Canvas` computes to, which a control's edge must differ from. */
const canvas = () => {
    const probe = document.createElement('span')
    probe.style.backgroundColor = 'Canvas'
    document.body.append(probe)
    const { backgroundColor } = getComputedStyle(probe)
    probe.remove()
    return backgroundColor
}

const keepsEdge = (element: Element) => {
    const style = getComputedStyle(element)
    expect(style.borderTopWidth).not.toBe('0px')
    expect(style.borderTopStyle).not.toBe('none')
    expect(style.borderTopColor).not.toBe(canvas())
}

describe('next visits in forced colours', () => {
    it('runs with forced colours active', () => {
        expect(matchMedia('(forced-colors: active)').matches).toBe(true)
    })

    it('the Book a date button keeps its edge apart from the canvas', async () => {
        await visit(SCHEDULE, { events: { [CHILD]: [] } })
        await loaded()
        const book = row('Child health').getByRole('button', {
            name: 'Book a date for Child health',
        })
        await expect.element(book).toBeVisible()
        keepsEdge(book.element())
    })

    it('the Close checkbox keeps its edge apart from the canvas', async () => {
        await visit(CLOSING)
        await loaded()
        const close = row('Child health').getByRole('checkbox', {
            name: 'Close Child health',
        })
        await expect.element(close).toBeVisible()
        keepsEdge(close.element())
    })
})
