import { page, userEvent } from 'vitest/browser'
import {
    CHILD_FORM,
    enrolMalaria,
    save,
    weigh,
} from '../../visit-form/__tests__/parts'
import {
    bodyOf,
    CHILD,
    CHILD_ENROLMENT,
    CLINIC,
    FOLLOW_UP,
    loaded,
    MALARIA_REVIEW,
    NOTE,
    NUTRITION,
    NUTRITION_CHECK,
    SCHEDULED,
    scheduledFollowUp,
} from '../../visit-form/__tests__/serve'
import { CLOSING, SCHEDULE } from './schedule'
import {
    dateOf,
    inStage,
    NUTRITION_HERE,
    oldCheck,
    pick,
    recordChildVisit,
    row,
    visit,
} from './visit'

test("an untouched suggestion is sent with the visit's save, and is not dirty", async () => {
    const onDirtyChange = vi.fn()
    const { bodies } = await visit(SCHEDULE, NUTRITION_HERE, { onDirtyChange })
    await loaded()
    await expect.element(row('Nutrition')).toHaveTextContent('Suggested')
    expect(onDirtyChange).not.toHaveBeenCalledWith(true)

    await enrolMalaria()
    await expect.element(row('Malaria care')).toHaveTextContent('Suggested')
    await userEvent.click(save())

    await expect.poll(() => bodies()).toHaveLength(1)
    const [body] = bodies()
    expect(inStage(body, MALARIA_REVIEW)).toMatchObject([
        { status: 'SCHEDULE', scheduledAt: '2026-11-24' },
    ])
    expect(inStage(body, NUTRITION_CHECK)).toMatchObject([
        { status: 'SCHEDULE', scheduledAt: '2026-11-17' },
    ])
})

test('starting care books the step once', async () => {
    const { bodies } = await visit()
    await loaded()
    await enrolMalaria()
    await userEvent.click(save())

    await expect.poll(() => bodies()).toHaveLength(1)
    const reviews = inStage(bodies()[0], MALARIA_REVIEW)
    // The incident date and 2 weeks, not the stage's own 7 days from enrolling.
    expect(reviews).toEqual([
        expect.objectContaining({
            status: 'SCHEDULE',
            scheduledAt: '2026-11-24',
        }),
    ])
})

test('moving a booking sends it whole at this clinic', async () => {
    const elsewhere = {
        ...scheduledFollowUp,
        orgUnit: 'clinic00002',
        dataValues: [{ dataElement: NOTE, value: 'Bring her card' }],
    }
    const { bodies } = await visit(SCHEDULE, {
        events: { [CHILD]: [elsewhere] },
    })
    await loaded()
    await expect.element(dateOf('Child health')).toHaveValue('2026-11-20')
    await pick('Child health', '2026-12-01')
    await userEvent.click(save())

    await expect.poll(() => bodies()).toHaveLength(1)
    expect(bodies()[0]?.events).toEqual([
        {
            event: SCHEDULED,
            programStage: FOLLOW_UP,
            enrollment: CHILD_ENROLMENT,
            orgUnit: CLINIC,
            status: 'SCHEDULE',
            scheduledAt: '2026-12-01',
            dataValues: [{ dataElement: NOTE, value: 'Bring her card' }],
        },
    ])
})

test('a held-back save focuses the date', async () => {
    const { imports } = await visit()
    await loaded()
    await pick('Child health', '2026-11-10')
    await userEvent.click(save())

    await expect.element(dateOf('Child health')).toHaveFocus()
    await expect
        .element(dateOf('Child health'))
        .toHaveAccessibleDescription(/Pick a day after the visit\./)
    expect(imports()).toEqual([])
})

test('an untouched row never holds the save back', async () => {
    const { bodies } = await visit(SCHEDULE, {
        ...NUTRITION_HERE,
    })
    await loaded()
    // Two weeks from her last check is past: the day after the visit.
    await expect.element(dateOf('Nutrition')).toHaveValue('2026-11-17')
    await recordChildVisit()
    await userEvent.click(save())

    await expect.poll(() => bodies()).toHaveLength(1)
    expect(inStage(bodies()[0], NUTRITION_CHECK)).toMatchObject([
        { status: 'SCHEDULE', scheduledAt: '2026-11-17' },
    ])
})

test('close completes the enrolment and skips her open bookings', async () => {
    const { bodies } = await visit(CLOSING)
    await loaded()
    await userEvent.click(
        row('Child health').getByRole('checkbox', {
            name: 'Close Child health',
        })
    )
    await userEvent.click(save())

    await expect.poll(() => bodies()).toHaveLength(1)
    const [{ enrollments, events }] = bodies()
    expect(enrollments).toEqual([
        expect.objectContaining({
            enrollment: CHILD_ENROLMENT,
            status: 'COMPLETED',
            completedAt: '2026-11-16',
            orgUnit: CLINIC,
        }),
    ])
    expect(events).toEqual([
        expect.objectContaining({ event: SCHEDULED, status: 'SKIPPED' }),
    ])
})

test('a close ticked before the row changed is not sent', async () => {
    const { bodies } = await visit(CLOSING)
    await loaded()
    await userEvent.click(
        row('Child health').getByRole('checkbox', {
            name: 'Close Child health',
        })
    )
    // The step's 2026-01-17 is after this visit: Child health has a next step again.
    await userEvent.fill(
        page.getByRole('textbox', { name: 'Visit date' }),
        '2026-01-12'
    )
    await userEvent.keyboard('{Tab}')
    await expect
        .element(row('Child health'))
        .not.toHaveTextContent('Nothing next.')
    await recordChildVisit()
    await userEvent.click(save())

    await expect.poll(() => bodies()).toHaveLength(1)
    const [{ enrollments, events }] = bodies()
    expect(enrollments).toBeUndefined()
    expect(events.filter(({ status }) => status === 'SKIPPED')).toEqual([])
})

test("a refused import's error shows under its row", async () => {
    const { imports } = await visit(SCHEDULE, {
        refuse: [
            () => ({
                status: 'ERROR',
                validationReport: {
                    errorReports: [
                        {
                            errorCode: 'E1000',
                            message: 'The booking cannot be moved',
                            trackerType: 'EVENT',
                            uid: SCHEDULED,
                        },
                    ],
                },
            }),
        ],
    })
    await loaded()
    await pick('Child health', '2026-12-01')
    await userEvent.click(save())

    await expect.poll(() => imports()).toHaveLength(1)
    await expect
        .element(dateOf('Child health'))
        .toHaveAccessibleDescription(/The booking cannot be moved/)
})

test('saving twice books once', async () => {
    const { bodies } = await visit(SCHEDULE, {
        ...NUTRITION_HERE,
    })
    await loaded()
    await recordChildVisit()
    await userEvent.click(save())
    await expect.poll(() => bodies()).toHaveLength(1)
    await pick('Nutrition', '2026-12-10')
    await userEvent.click(save())

    await expect.poll(() => bodies()).toHaveLength(2)
    const checks = bodies().map((body) => inStage(body, NUTRITION_CHECK))
    expect(checks.map((each) => each.length)).toEqual([1, 1])
    expect(checks[1]?.[0]?.event).toBe(checks[0]?.[0]?.event)
    expect(checks.map((each) => each[0]?.scheduledAt)).toEqual([
        '2026-11-17',
        '2026-12-10',
    ])
})

test('a save before her record is read again sends the date she saved, not the suggestion', async () => {
    const later = { failRecord: () => {} }
    const { bodies, failRecord } = await visit(SCHEDULE, {
        ...NUTRITION_HERE,
        // Her record is not read again after the first save.
        refuse: [
            () => {
                later.failRecord()
                return undefined
            },
        ],
    })
    later.failRecord = failRecord
    await loaded()
    await pick('Nutrition', '2026-12-10')
    await recordChildVisit()
    await userEvent.click(save())
    await expect.poll(() => bodies()).toHaveLength(1)
    await expect.element(dateOf('Nutrition')).toHaveValue('2026-12-10')

    await weigh(CHILD_FORM, '16')
    await userEvent.click(save())
    await expect.poll(() => bodies()).toHaveLength(2)
    const checks = bodies().map((body) => inStage(body, NUTRITION_CHECK))
    expect(checks[1]).toEqual([
        expect.objectContaining({
            event: checks[0]?.[0]?.event,
            scheduledAt: '2026-12-10',
        }),
    ])
})

test('after a save the row reads the new booking', async () => {
    const later = { keep: (_data: Parameters<typeof bodyOf>[0]) => {} }
    const { bodies, setEvents } = await visit(SCHEDULE, {
        ...NUTRITION_HERE,
        refuse: [
            (data) => {
                later.keep(data)
                return undefined
            },
        ],
    })
    // DHIS2 keeps the booking it was sent, which her record then holds.
    later.keep = (data) => {
        for (const sent of bodyOf(data).events) {
            if (sent.programStage === NUTRITION_CHECK) {
                setEvents(NUTRITION, [
                    oldCheck,
                    {
                        ...oldCheck,
                        event: sent.event,
                        status: 'SCHEDULE',
                        occurredAt: '',
                        scheduledAt: `${sent.scheduledAt}T00:00:00.000`,
                    },
                ])
            }
        }
    }
    await loaded()
    await expect.element(row('Nutrition')).toHaveTextContent('Suggested')
    await recordChildVisit()
    await userEvent.click(save())

    await expect.poll(() => bodies()).toHaveLength(1)
    await expect.element(row('Nutrition')).toHaveTextContent('Booked')
    await expect.element(dateOf('Nutrition')).toHaveValue('2026-11-17')
})
