import { page } from 'vitest/browser'
import { useEventFormFlags } from '../hooks/useEventFormFlags'
import { CHILD_VISIT_RULES, SAVED_VISIT } from '../test/childVisit'
import { renderForm } from '../test/serve'
import { EventFormSummary } from './EventFormSummary'

const summary = () => {
    const found = document.querySelector('[data-slot="event-form-summary"]')
    if (found === null) {
        throw new Error('The summary is missing')
    }
    return found
}

const rows = () =>
    [...summary().querySelectorAll('dl > div')].map((row) => [
        row.querySelector('dt')?.textContent,
        row.querySelector('dd')?.textContent,
    ])

const FLAGGED_VISIT = {
    ...SAVED_VISIT,
    dataValues: [
        { dataElement: 'labWeight01', value: '120' },
        { dataElement: 'labTempC001', value: '44' },
        { dataElement: 'labSexCode1', value: 'F' },
        { dataElement: 'labOutcome1', value: 'HOME' },
    ],
}

const RULES = {
    programRules: [
        ...CHILD_VISIT_RULES.programRules,
        {
            id: 'labRule0099',
            name: 'Malaria test missing',
            displayName: 'Malaria test missing',
            condition: '#{temp} > 38.5',
            programRuleActions: [
                {
                    id: 'labActn0990',
                    programRuleActionType: 'SHOWWARNING',
                    content: 'Test for malaria today',
                    displayContent: 'Test for malaria today',
                    dataElement: { id: 'labMalaria1' },
                },
            ],
        },
    ],
}

const Flags = () => {
    const flags = useEventFormFlags()
    return <pre data-testid="flags">{JSON.stringify(flags)}</pre>
}

const flagsRead = () =>
    JSON.parse(page.getByTestId('flags').element().textContent ?? '[]')

const renderFlagged = (flags: boolean) =>
    renderForm(
        { event: FLAGGED_VISIT, rules: RULES },
        {
            eventId: SAVED_VISIT.event,
            occurredAt: '2099-01-01',
            children: (
                <>
                    <EventFormSummary flags={flags} />
                    <Flags />
                </>
            ),
        }
    )

test('marks a flagged answer, gives an unanswered flagged field a row, and lists the form’s own above', async () => {
    await renderFlagged(true)
    await expect
        .poll(rows)
        .toContainEqual([
            'Temperature (°C)',
            '44Warning: Fever: test for malariaError: A temperature above 43 °C is not possible',
        ])
    expect(rows()).toContainEqual([
        'Malaria test',
        'Warning: Test for malaria today',
    ])
    expect(rows()).toContainEqual(['Weight (kg)', '120'])
    expect(rows().map(([label]) => label)).not.toContain('Pregnant')
    const first = summary().firstElementChild
    expect(first?.textContent).toBe('Error: The visit date is in the future')
    expect(summary().textContent).not.toContain('Check the weight')
    expect(summary().textContent).not.toContain('Answer Pregnant')
})

test('says no flag without `flags`', async () => {
    await renderFlagged(false)
    await expect.poll(rows).toContainEqual(['Temperature (°C)', '44'])
    expect(rows().map(([label]) => label)).not.toContain('Malaria test')
    expect(summary().textContent).not.toMatch(/Warning|Error/)
    expect(
        summary().querySelector('[data-slot="event-form-summary-flags"]')
    ).toBeNull()
})

test('useEventFormFlags gives the warnings and errors in page order, then the form’s own', async () => {
    await renderFlagged(false)
    await expect.poll(flagsRead).toHaveLength(4)
    expect(flagsRead()).toEqual([
        {
            fieldId: 'labTempC001',
            label: 'Temperature (°C)',
            value: '44',
            kind: 'warning',
            text: 'Fever: test for malaria',
        },
        {
            fieldId: 'labTempC001',
            label: 'Temperature (°C)',
            value: '44',
            kind: 'error',
            text: 'A temperature above 43 °C is not possible',
        },
        {
            fieldId: 'labMalaria1',
            label: 'Malaria test',
            kind: 'warning',
            text: 'Test for malaria today',
        },
        { kind: 'error', text: 'The visit date is in the future' },
    ])
})
