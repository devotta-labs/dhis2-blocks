import { page, userEvent } from 'vitest/browser'
import { render } from 'vitest-browser-react'
import { formatCalendarDate } from '@/components/dhis2-value-display'
import {
    addForm,
    CHILD,
    editable,
    formOf,
    loaded,
} from '../../visit-form/__tests__/serve'
import { NextVisits } from '../ui/NextVisits'
import { CLOSING, SCHEDULE } from './schedule'
import { dateOf, nextVisits, row, visit } from './visit'

const MALARIA_FORM = 'Malaria test · Malaria care'
const NUTRITION_FORM = 'Nutrition check · Nutrition'

/** The programme of each row, in order. */
const rowPrograms = () =>
    [...nextVisits().element().querySelectorAll('[role="group"]')].map(
        (group) =>
            document.getElementById(
                group.getAttribute('aria-labelledby')?.split(' ')[0] ?? ''
            )?.textContent
    )

const typeIncident = async (date: string) => {
    await userEvent.fill(
        formOf(MALARIA_FORM).getByRole('textbox', { name: 'Incident date' }),
        date
    )
    await userEvent.keyboard('{Tab}')
}

test('throws outside VisitForm', async () => {
    const quiet = vi.spyOn(console, 'error').mockImplementation(() => {})
    await expect(render(<NextVisits schedule={SCHEDULE} />)).rejects.toThrow(
        /Visit form parts must be rendered inside VisitForm/
    )
    quiet.mockRestore()
})

test('one row per scheduled programme she is in or starting, in the schedule order', async () => {
    await visit()
    await loaded()
    await expect.element(row('Child health')).toBeVisible()
    expect(rowPrograms()).toEqual(['Child health'])

    await addForm(/^Nutrition check/)
    await expect.element(row('Nutrition')).toBeVisible()
    await addForm(/^Malaria test/)
    await expect.element(row('Malaria care')).toBeVisible()
    expect(rowPrograms()).toEqual(['Malaria care', 'Nutrition', 'Child health'])
})

test('a programme the clinic does not offer has no row', async () => {
    const AWAY = 'progAway001'
    await visit(
        {
            programs: [
                ...SCHEDULE.programs,
                {
                    programId: AWAY,
                    kind: 'onRequest',
                    step: {
                        programStageId: 'stgAway0001',
                        label: 'Away check',
                        reason: 'Asked for',
                    },
                },
            ],
        },
        { alsoEnrolledIn: AWAY }
    )
    await loaded()
    await expect.element(row('Child health')).toBeVisible()
    expect(rowPrograms()).toEqual(['Child health'])
})

test('a booked row', async () => {
    await visit()
    await loaded()
    const child = row('Child health')
    await expect
        .element(child)
        .toHaveTextContent('Check-up follow-up · Asked for')
    await expect.element(child).toHaveTextContent('Booked')
    await expect.element(dateOf('Child health')).toHaveValue('2026-11-20')
})

test('onRequest: Book a date reveals the field, and Don’t book takes it away', async () => {
    await visit(SCHEDULE, { events: { [CHILD]: [] } })
    await loaded()
    const child = row('Child health')
    await expect.element(child).toHaveTextContent('Not booked.')
    const book = child.getByRole('button', {
        name: 'Book a date for Child health',
    })
    await userEvent.click(book)
    await expect.element(dateOf('Child health')).toHaveFocus()
    await expect.element(dateOf('Child health')).toHaveValue('')
    await expect
        .element(child)
        .toHaveTextContent('Check-up follow-up · Asked for')

    await userEvent.click(child.getByRole('button', { name: "Don't book" }))
    expect(dateOf('Child health').query()).toBeNull()
    await expect.element(book).toHaveFocus()
})

test('a suggestion follows a form added and an incident date typed', async () => {
    await visit()
    await loaded()
    await addForm(/^Malaria test/)
    const malaria = row('Malaria care')
    await expect.element(malaria).toHaveTextContent('Malaria review · 2 weeks')
    await expect.element(malaria).toHaveTextContent('Suggested')
    // The visit date stands for the incident date until one is typed, as the visit sends it.
    await expect.element(dateOf('Malaria care')).toHaveValue('2026-11-30')

    await typeIncident('2026-11-13')
    await expect.element(dateOf('Malaria care')).toHaveValue('2026-11-27')

    await userEvent.click(
        formOf(MALARIA_FORM).getByRole('button', {
            name: `Remove ${MALARIA_FORM}`,
        })
    )
    await expect.element(malaria).not.toBeInTheDocument()
})

test('a suggestion follows a live form value', async () => {
    await visit()
    await loaded()
    await addForm(/^Nutrition check/)
    await expect.element(dateOf('Nutrition')).toHaveValue('2026-11-30')
    await expect
        .element(row('Nutrition'))
        .toHaveTextContent('Nutrition check · in 2 weeks')

    await editable(NUTRITION_FORM)
    await userEvent.click(
        formOf(NUTRITION_FORM).getByRole('textbox', {
            name: 'Note',
            exact: true,
        })
    )
    await userEvent.keyboard('high{Tab}')
    await expect.element(dateOf('Nutrition')).toHaveValue('2026-12-16')
    await expect
        .element(row('Nutrition'))
        .toHaveTextContent('Nutrition check · in a month')
})

test('her date stays over a new suggestion', async () => {
    await visit()
    await loaded()
    await addForm(/^Malaria test/)
    await expect.element(dateOf('Malaria care')).toHaveValue('2026-11-30')
    await userEvent.fill(dateOf('Malaria care'), '2026-12-05')
    await userEvent.keyboard('{Tab}')

    await typeIncident('2026-11-13')
    await expect
        .element(dateOf('Malaria care'))
        .toHaveAccessibleDescription(
            new RegExp(
                `Suggested ${formatCalendarDate('2026-11-27', 'iso8601')}$`
            )
        )
    await expect.element(dateOf('Malaria care')).toHaveValue('2026-12-05')
})

test('nothing next offers to close', async () => {
    await visit(CLOSING)
    await loaded()
    const child = row('Child health')
    await expect.element(child).toHaveTextContent('Nothing next.')
    const close = child.getByRole('checkbox', { name: 'Close Child health' })
    await expect.element(close).not.toBeChecked()
    await expect
        .element(close)
        .toHaveAccessibleDescription(
            'Any bookings left open in it are marked skipped.'
        )
})

test('each row is a group named by its programme and step', async () => {
    await visit()
    await loaded()
    await addForm(/^Malaria test/)
    await expect
        .element(
            nextVisits().getByRole('group', {
                name: 'Malaria care Malaria review · 2 weeks',
                exact: true,
            })
        )
        .toBeVisible()
    await expect
        .element(
            nextVisits().getByRole('group', {
                name: 'Child health Check-up follow-up · Asked for',
                exact: true,
            })
        )
        .toBeVisible()
})

test('the section is named by its heading, which a jump can focus', async () => {
    await visit()
    await loaded()
    const heading = page.getByRole('heading', { level: 2, name: 'Next visits' })
    await expect.element(heading).toHaveAttribute('tabindex', '-1')
    await expect.element(nextVisits()).toBeVisible()
})
