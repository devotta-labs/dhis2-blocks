import { SAVED_VISIT } from '../test/childVisit'
import { renderForm } from '../test/serve'
import { EventFormSummary } from './EventFormSummary'

const renderSummary = (columns: boolean, width: string) =>
    renderForm(
        { event: SAVED_VISIT },
        {
            eventId: SAVED_VISIT.event,
            className: 'max-w-none',
            children: (
                <div style={{ width }}>
                    <EventFormSummary columns={columns} />
                </div>
            ),
        }
    )

const lists = () => [
    ...document.querySelectorAll('[data-slot="event-form-summary"] dl'),
]

const firstRow = () => {
    const row = lists()[0]?.querySelector('div')
    const label = row?.querySelector('dt')?.getBoundingClientRect()
    const answer = row?.querySelector('dd')?.getBoundingClientRect()
    if (label === undefined || answer === undefined) {
        throw new Error('The summary has no row')
    }
    return { label, answer }
}

test('with columns, puts a label beside its answer, as wide as the labels need', async () => {
    await renderSummary(true, '60rem')
    await expect.poll(() => lists().length).toBeGreaterThan(0)
    const { label, answer } = firstRow()
    expect(answer.top).toBe(label.top)
    expect(answer.left).toBeGreaterThan(label.right)
    expect(label.width).toBeLessThan(0.6 * 960)
    const labels = [...(lists()[0]?.querySelectorAll('dt') ?? [])].map(
        (each) => each.getBoundingClientRect().width
    )
    expect(new Set(labels).size).toBe(1)
})

test('with columns, puts a label over its answer in a narrow column', async () => {
    await renderSummary(true, '14rem')
    await expect.poll(() => lists().length).toBeGreaterThan(0)
    const { label, answer } = firstRow()
    expect(answer.top).toBeGreaterThanOrEqual(label.bottom)
    expect(answer.left).toBe(label.left)
})

test('without columns, keeps a label beside its answer at any width', async () => {
    await renderSummary(false, '14rem')
    await expect.poll(() => lists().length).toBeGreaterThan(0)
    const { label, answer } = firstRow()
    expect(answer.top).toBe(label.top)
})
