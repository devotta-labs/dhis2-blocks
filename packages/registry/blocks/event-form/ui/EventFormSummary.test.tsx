import {
    CHILD_VISIT,
    RULES_CHANGED_VISIT,
    SAVED_VISIT,
} from '../test/childVisit'
import { editable, renderForm } from '../test/serve'
import { EventFormFields } from './EventFormFields'
import { EventFormSummary } from './EventFormSummary'

const summary = () => {
    const found = document.querySelector('[data-slot="event-form-summary"]')
    if (found === null) {
        throw new Error('The summary is missing')
    }
    return found
}

/** Each row of the summary as its label and its answer, as text. */
const rows = () =>
    [...summary().querySelectorAll('dl > div')].map((row) => [
        row.querySelector('dt')?.textContent,
        row.querySelector('dd')?.textContent,
    ])
const labels = () => rows().map(([label]) => label)
const headings = () =>
    [...summary().querySelectorAll('h2')].map((heading) => heading.textContent)
/** The names beside the boxes of one field's answer. */
const boxes = (label: string) =>
    [...summary().querySelectorAll('dl > div')]
        .filter((row) => row.querySelector('dt')?.textContent === label)
        .flatMap((row) =>
            [...row.querySelectorAll('li')].map((item) => item.textContent)
        )

const renderSummary = async (
    event: typeof SAVED_VISIT,
    {
        blank = false,
        newEvent = false,
        occurredAt,
    }: { blank?: boolean; newEvent?: boolean; occurredAt?: string } = {}
) => {
    await renderForm(
        { event },
        {
            eventId: newEvent ? undefined : CHILD_VISIT.eventId,
            occurredAt,
            children: (
                <>
                    <EventFormFields />
                    <EventFormSummary blank={blank} />
                </>
            ),
        }
    )
    await editable()
}

describe('as a record', () => {
    test('lists each answered field with its answer as text, under its section', async () => {
        await renderSummary(SAVED_VISIT)
        await expect.poll(rows).toContainEqual(['Daily total (mg)', '96'])
        expect(rows()).toEqual([
            ['Visit date', 'Nov 2, 2026'],
            ['Weight (kg)', '12'],
            ['Temperature (°C)', '37.2'],
            ['Paracetamol dose (mg)', '24'],
            ['Daily total (mg)', '96'],
            ['Sex', 'Female'],
            ['Pregnant', 'No'],
            ['Outcome', 'Sent home'],
        ])
        expect(labels()).not.toContain('Danger signs')
        expect(labels()).not.toContain('Malaria test')
        expect(headings()).toEqual(['Measurements', 'Patient', 'Assessment'])
    })

    test('leaves out a section with nothing answered, heading and all', async () => {
        await renderSummary({
            ...SAVED_VISIT,
            dataValues: [{ dataElement: 'labWeight01', value: '12' }],
        })
        await expect.poll(rows).toContainEqual(['Weight (kg)', '12'])
        expect(headings()).toEqual(['Measurements'])
    })

    test('says "Nothing recorded" when nothing is answered and the host dates the form', async () => {
        await renderSummary(SAVED_VISIT, {
            newEvent: true,
            occurredAt: '2026-11-02',
        })
        expect(summary().textContent).toBe('Nothing recorded')
        expect(summary().querySelector('dl')).toBeNull()
    })

    test('leaves out a field a rule hides, though it holds a value', async () => {
        await renderSummary(RULES_CHANGED_VISIT)
        await expect.poll(rows).toContainEqual(['Temperature (°C)', '35.5'])
        expect(labels()).not.toContain('Malaria test')
        expect(labels()).not.toContain('Pregnant')
    })

    test('has no event date row when the host dates the form', async () => {
        await renderSummary(SAVED_VISIT, { occurredAt: '2026-11-02' })
        await expect.poll(rows).toContainEqual(['Weight (kg)', '12'])
        expect(labels()).not.toContain('Visit date')
    })

    test('gives its headings no id, so the page has no id twice', async () => {
        await renderSummary(SAVED_VISIT)
        await expect.poll(headings).toContain('Measurements')
        for (const heading of summary().querySelectorAll('h2')) {
            expect(heading.hasAttribute('id')).toBe(false)
        }
        const ids = [...document.querySelectorAll('[id]')].map(({ id }) => id)
        expect(ids.length).toBeGreaterThan(0)
        expect(new Set(ids).size).toBe(ids.length)
    })
})

describe('blank', () => {
    // A fever: the malaria test is required, and "Not done" is no longer an option.
    const FEVER_VISIT = {
        ...SAVED_VISIT,
        dataValues: SAVED_VISIT.dataValues.map((value) =>
            value.dataElement === 'labTempC001'
                ? { ...value, value: '39' }
                : value
        ),
    }

    test('lists every field the rules show, answered or not, and no answer', async () => {
        await renderSummary(FEVER_VISIT, { blank: true })
        await expect.poll(labels).toContain('Malaria test Required')
        expect(labels()).toEqual([
            'Visit date',
            'Weight (kg) Required',
            'Temperature (°C)',
            'Paracetamol dose (mg)',
            'Daily total (mg)',
            'Sex',
            'Pregnant',
            'Danger signs',
            'Malaria test Required',
            'Outcome',
        ])
        // The rules hide the follow-up section for a child sent home.
        expect(labels()).not.toContain('Follow-up date')
        expect(headings()).toEqual(['Measurements', 'Patient', 'Assessment'])
        const text = summary().textContent ?? ''
        for (const stored of ['12', '39', '24', '96', '2026']) {
            expect(text).not.toContain(stored)
        }
    })

    test('gives a short choice a box per option, leaving out an option a rule hides', async () => {
        await renderSummary(FEVER_VISIT, { blank: true })
        await expect.poll(labels).toContain('Malaria test Required')
        expect(boxes('Malaria test Required')).toEqual(['Positive', 'Negative'])
        expect(boxes('Outcome')).toEqual([
            'Sent home',
            'Referred to clinic',
            'Referred to hospital',
        ])
        expect(boxes('Pregnant')).toEqual(['Yes', 'No'])
        expect(boxes('Weight (kg) Required')).toEqual([])
    })

    test('has an event date row unless the host dates the form', async () => {
        await renderSummary(FEVER_VISIT, {
            blank: true,
            occurredAt: '2026-11-02',
        })
        await expect.poll(labels).toContain('Weight (kg) Required')
        expect(labels()).not.toContain('Visit date')
    })
})
