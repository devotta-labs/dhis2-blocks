import { page } from 'vitest/browser'
import { render } from 'vitest-browser-react'
import { useDueItem } from '../ui/context'
import { DueAndMissedAction } from '../ui/DueAndMissedAction'
import { DueAndMissedEmpty } from '../ui/DueAndMissedEmpty'
import { DueAndMissedHeading } from '../ui/DueAndMissedHeading'
import { DueAndMissedList } from '../ui/DueAndMissedList'
import { DueLateness } from '../ui/DueLateness'
import { event, NAMES, record, renderDue, schedule, step } from './serve'

const BOOKINGS = record(
    event('e4', 's4', '2026-12-09'),
    event('e5', 's5', '2026-11-18'),
    event('e6', 's6', '2026-11-12'),
    event('e7', 's7', '2026-06-12')
)
const SCHEDULE = schedule(
    step('s4', 'ANC contact 4'),
    step('s5', 'ANC contact 5'),
    step('s6', 'ANC contact 6', 14),
    step('s7', 'ANC contact 7', 30)
)

const StartAction = ({ href }: { href?: string }) => {
    useDueItem()
    return href === undefined ? (
        <DueAndMissedAction>Start</DueAndMissedAction>
    ) : (
        <DueAndMissedAction href={href}>Start</DueAndMissedAction>
    )
}

describe('DueAndMissed', () => {
    it('the section is named by its heading', async () => {
        await renderDue({ record: BOOKINGS })
        const heading = page.getByRole('heading', { name: 'Due and missed' })
        await expect.element(heading).toHaveAttribute('tabindex', '-1')
        expect(heading.element().tagName).toBe('H2')
        await expect
            .element(page.getByRole('region', { name: 'Due and missed' }))
            .toBeVisible()
    })

    it('takes the heading text, id and level it is given', async () => {
        await renderDue({
            record: BOOKINGS,
            headingLevel: 3,
            children: (
                <DueAndMissedHeading id="due">
                    Due and overdue
                </DueAndMissedHeading>
            ),
        })
        const heading = page.getByRole('heading', { name: 'Due and overdue' })
        expect(heading.element().tagName).toBe('H3')
        await expect.element(heading).toHaveAttribute('id', 'due')
        await expect
            .element(page.getByRole('region', { name: 'Due and overdue' }))
            .toHaveAttribute('aria-labelledby', 'due')
    })

    it('default parts in order: heading, notice, list, empty', async () => {
        await renderDue({
            record: {
                ...record(event('e4', 's4', '2026-12-09')),
                unavailable: ['p2'],
            },
        })
        await expect.element(page.getByRole('listitem')).toBeVisible()
        const region = page.getByRole('region').element()
        const order = [...region.children].map(
            (part) =>
                part.tagName +
                (part.textContent?.includes('could not') ? '!' : '')
        )
        expect(order).toEqual(['H2', 'DIV!', 'UL'])
        expect(page.getByText('Nothing due.').elements()).toHaveLength(0)
    })

    it('says the state in words', async () => {
        await renderDue({ record: BOOKINGS, schedule: SCHEDULE })
        const item = (label: string) =>
            page.getByRole('listitem').filter({ hasText: label })
        await expect
            .element(item('ANC contact 4'))
            .toHaveTextContent('Due Dec 9, 2026')
        await expect
            .element(item('ANC contact 5'))
            .toHaveTextContent('Due today')
        await expect
            .element(item('ANC contact 6'))
            .toHaveTextContent('Due Nov 12, 2026')
        await expect
            .element(item('ANC contact 6').getByText('6 days late'))
            .toBeVisible()
        await expect
            .element(item('ANC contact 7').getByText('Missed'))
            .toBeVisible()
        await expect
            .element(item('ANC contact 7'))
            .toHaveTextContent('due Jun 12, 2026, 5 months late')
    })

    it('the notice names an unavailable programme', async () => {
        await renderDue({
            record: { ...record(), unavailable: ['p2'] },
        })
        await expect
            .element(
                page.getByText(
                    'Pregnancy care could not be read. What is due there is not shown.'
                )
            )
            .toBeVisible()
    })

    it('shows a programme name as written, not as HTML codes', async () => {
        const name = "HIV/AIDS & Mother's care"
        await renderDue(
            {
                record: {
                    ...record(event('e4', 's4', '2026-12-09')),
                    unavailable: ['p2'],
                },
            },
            () => ({
                programs: [
                    {
                        id: 'p1',
                        displayName: name,
                        programStages: [{ id: 's4', displayName: 'Four' }],
                    },
                    { id: 'p2', displayName: name, programStages: [] },
                ],
            })
        )
        await expect
            .element(
                page.getByText(
                    `${name} could not be read. What is due there is not shown.`
                )
            )
            .toBeVisible()
        await expect.element(page.getByRole('listitem')).toHaveTextContent(name)
    })

    it('names load: a skeleton stands for the programme name', async () => {
        await renderDue(
            { record: record(event('e4', 's4', '2026-12-09')) },
            () => new Promise(() => {})
        )
        const item = page.getByRole('listitem')
        await expect.element(item).toBeVisible()
        expect(
            item.element().querySelectorAll('[data-slot="skeleton"]')
        ).toHaveLength(1)
    })

    it('names fail: the items still show, labelled from the schedule or "A booked form"', async () => {
        const fail = () => Promise.reject(new Error('no'))
        await renderDue(
            {
                record: record(
                    event('e4', 's4', '2026-12-09'),
                    event('e5', 's5', '2026-12-10')
                ),
                schedule: schedule(step('s4', 'ANC contact 4')),
            },
            fail
        )
        await expect.element(page.getByText('ANC contact 4')).toBeVisible()
        await expect.element(page.getByText('A booked form')).toBeVisible()
        await expect
            .element(page.getByText('ANC', { exact: true }))
            .not.toBeInTheDocument()
    })

    it('actions name their item', async () => {
        await renderDue({
            record: record(
                event('e4', 's4', '2026-12-09'),
                event('e5', 's5', '2026-12-10')
            ),
            schedule: schedule(
                step('s4', 'ANC contact 4'),
                step('s5', 'ANC contact 5')
            ),
            children: <DueAndMissedList action={<StartAction />} />,
        })
        await expect
            .element(page.getByRole('button', { name: 'Start ANC contact 4' }))
            .toBeVisible()
        await expect
            .element(page.getByRole('button', { name: 'Start ANC contact 5' }))
            .toBeVisible()
    })

    it('an action with href is a link of the same name', async () => {
        await renderDue({
            record: record(event('e4', 's4', '2026-12-09')),
            schedule: schedule(step('s4', 'ANC contact 4')),
            children: <DueAndMissedList action={<StartAction href="/go" />} />,
        })
        await expect
            .element(page.getByRole('link', { name: 'Start ANC contact 4' }))
            .toHaveAttribute('href', '/go')
    })

    it('empty: says so and draws no list', async () => {
        await renderDue({
            record: record(),
            children: (
                <>
                    <DueAndMissedList />
                    <DueAndMissedEmpty />
                </>
            ),
        })
        await expect.element(page.getByText('Nothing due.')).toBeVisible()
        expect(page.getByRole('list').elements()).toHaveLength(0)
    })

    it('programme names read once loaded', async () => {
        await renderDue({ record: record(event('e4', 's4', '2026-12-09')) })
        await expect
            .element(page.getByRole('listitem'))
            .toHaveTextContent('Contact four')
        await expect
            .element(page.getByRole('listitem'))
            .toHaveTextContent(NAMES.programs[0]?.displayName ?? '')
    })
})

describe('DueLateness', () => {
    const show = (scheduledAt: string) =>
        render(
            <p data-testid="late">
                <DueLateness
                    scheduledAt={scheduledAt}
                    calendar="gregorian"
                    today="2026-11-18"
                />
            </p>
        )
    it('says how late a past booking is', async () => {
        await show('2026-06-12')
        await expect
            .element(page.getByTestId('late'))
            .toHaveTextContent('5 months late')
    })
    it.each(['2026-12-09', '2026-11-18'])(
        'says nothing for %s',
        async (day) => {
            await show(day)
            await expect.element(page.getByTestId('late')).toHaveTextContent('')
        }
    )
})
