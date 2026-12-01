import { page, userEvent } from 'vitest/browser'
import type { ImportReport } from '@/components/event-form'
import { liveRegion } from '../../../test/liveRegion'
import { recorded } from '../../event-form/test/serve'
import type { VisitFormSaved } from '../ui/VisitForm'
import {
    addForm,
    CHILD,
    CHILD_VISIT,
    CLINIC,
    editable,
    FOLLOW_UP,
    formOf,
    loaded,
    MALARIA,
    MALARIA_REVIEW,
    PERSON,
    renderVisit,
    SCHEDULED,
    savedChildVisit,
    scheduledFollowUp,
} from './serve'
import {
    CHILD_FORM,
    MALARIA_FORM,
    NEXT,
    weight,
    weigh,
    save,
    booked,
    Part,
    read,
    parts,
    typeNext,
    enrolMalaria,
} from './parts'

test('contributed objects travel in the same import', async () => {
    const { imports, bodies } = await renderVisit({}, { children: parts() })
    await loaded()
    await addForm(/^Child visit/)
    await weigh(CHILD_FORM, '15')
    await typeNext('2026-12-01')
    await userEvent.click(save())

    await expect.poll(() => imports()).toHaveLength(1)
    expect(
        bodies()[0]?.events.map(({ programStage, status, scheduledAt }) => [
            programStage,
            status,
            scheduledAt,
        ])
    ).toEqual([
        [CHILD_VISIT, 'ACTIVE', undefined],
        [FOLLOW_UP, 'SCHEDULE', '2026-12-01'],
    ])
})

test('a contribution can name a starting enrolment and its auto-scheduled event without duplicating it', async () => {
    const { bodies } = await renderVisit(
        {},
        {
            children: parts(
                <Part
                    send={({ enrollments, events, typed }) => {
                        const enrolment = enrollments.get(MALARIA)
                        const review = events
                            .get(MALARIA)
                            ?.find(({ auto }) => auto)
                        return enrolment === undefined || review === undefined
                            ? {}
                            : {
                                  events: [
                                      {
                                          event: review.eventId,
                                          program: MALARIA,
                                          programStage: review.programStageId,
                                          enrollment: enrolment.enrollmentId,
                                          trackedEntity: PERSON,
                                          orgUnit: CLINIC,
                                          status: 'SCHEDULE',
                                          scheduledAt: typed,
                                          dataValues: [],
                                      },
                                  ],
                              }
                    }}
                />
            ),
        }
    )
    await loaded()
    await enrolMalaria()
    await typeNext('2026-12-01')
    await userEvent.click(save())

    await expect.poll(() => bodies()).toHaveLength(1)
    const [{ enrollments = [], events }] = bodies()
    const reviews = events.filter(
        ({ programStage }) => programStage === MALARIA_REVIEW
    )
    expect(reviews).toHaveLength(1)
    expect(reviews[0]).toMatchObject({
        scheduledAt: '2026-12-01',
        enrollment: enrollments[0]?.enrollment,
    })
})

test('a contribution not ok holds the save back and focus goes to the first blocker in page order', async () => {
    const { imports } = await renderVisit(
        {},
        { children: parts(<Part required />) }
    )
    await loaded()
    await addForm(/^Child visit/)
    await editable(CHILD_FORM)
    await userEvent.click(save())
    await expect.element(weight(CHILD_FORM)).toHaveFocus()

    await weigh(CHILD_FORM, '15')
    await userEvent.click(save())
    await expect
        .element(page.getByRole('textbox', { name: 'Next visit' }))
        .toHaveFocus()
    expect(imports()).toEqual([])

    await userEvent.keyboard('2026-12-01')
    await userEvent.click(save())
    await expect.poll(() => imports()).toHaveLength(1)
})

test('refusal on a contributed event goes to its contribution', async () => {
    const reports: ImportReport[] = []
    const { imports } = await renderVisit(
        {
            refuse: [
                () => ({
                    status: 'ERROR',
                    validationReport: {
                        errorReports: [
                            {
                                errorCode: 'E1000',
                                message: 'The next visit cannot be booked',
                                trackerType: 'EVENT',
                                uid: NEXT,
                            },
                        ],
                    },
                }),
            ],
        },
        { children: parts(<Part reports={reports} />) }
    )
    await loaded()
    await addForm(/^Child visit/)
    await weigh(CHILD_FORM, '15')
    await typeNext('2026-12-01')
    await userEvent.click(save())

    await expect.poll(() => imports()).toHaveLength(1)
    await expect
        .poll(() =>
            reports.flatMap(({ validationReport }) =>
                validationReport.errorReports.map(({ message }) => message)
            )
        )
        .toEqual(['The next visit cannot be booked'])
    const alert = page.getByRole('alert').filter({ hasText: "Didn't save" })
    await expect.element(alert).toBeVisible()
    await expect.element(alert).not.toHaveTextContent('cannot be booked')
    await expect.element(weight(CHILD_FORM)).toHaveValue('15')
})

test('a dirty contribution makes the visit dirty and saves alone', async () => {
    const {
        callback: onDirtyChange,
        values: dirtyWith,
        until: dirty,
    } = recorded<boolean>()
    const {
        callback: onSaved,
        values: savedWith,
        until: saved,
    } = recorded<VisitFormSaved>()
    const { bodies } = await renderVisit(
        { events: { [CHILD]: [savedChildVisit, scheduledFollowUp] } },
        { children: parts(), onDirtyChange, onSaved }
    )
    await loaded()
    await expect.element(formOf(CHILD_FORM)).toBeVisible()
    expect(dirtyWith).toEqual([])

    await typeNext('2026-12-01')
    await dirty((values) => values.at(-1) === true)
    await userEvent.click(save())

    await expect.poll(() => bodies()).toHaveLength(1)
    expect(bodies()[0]).toEqual({
        events: [expect.objectContaining({ event: NEXT })],
    })
    await saved((values) => values.length > 0)
    expect(savedWith).toEqual([{ eventIds: [NEXT], enrollmentIds: [] }])
    await dirty((values) => values.at(-1) === false)
})

test('removing the starting form drops its enrolment id', async () => {
    const { bodies } = await renderVisit(
        {},
        {
            children: parts(
                <Part
                    send={({ events }) => ({
                        events: [...events.values()]
                            .flat()
                            .filter(({ auto }) => auto)
                            .map(({ eventId }) => ({
                                ...booked('2026-12-01', eventId),
                            })),
                    })}
                />
            ),
        }
    )
    await loaded()
    await addForm(/^Malaria test/)
    await expect
        .poll(() => read().enrollments[MALARIA])
        .toMatchObject({ starting: true, isNew: true })
    const { enrollmentId } = read().enrollments[MALARIA]

    await userEvent.click(
        formOf(MALARIA_FORM).getByRole('button', {
            name: `Remove ${MALARIA_FORM}`,
        })
    )
    await expect.poll(() => read().enrollments[MALARIA]).toBeUndefined()
    await addForm(/^Child visit/)
    await weigh(CHILD_FORM, '15')
    await userEvent.click(save())

    await expect.poll(() => bodies()).toHaveLength(1)
    expect(JSON.stringify(bodies()[0])).not.toContain(enrollmentId)
    expect(bodies()[0]?.enrollments).toBeUndefined()
})

test('a second save while sending sends nothing, and a part that turned dirty during the send stays dirty', async () => {
    const onDirtyChange = vi.fn()
    const {
        callback: onSaved,
        values: savedWith,
        until: saved,
    } = recorded<VisitFormSaved>()
    const { imports, releaseImport } = await renderVisit(
        {
            holdImports: true,
            events: { [CHILD]: [savedChildVisit, scheduledFollowUp] },
        },
        { children: parts(), onDirtyChange, onSaved }
    )
    await loaded()
    await typeNext('2026-12-01')
    await userEvent.click(save())
    const saving = page.getByRole('button', { name: 'Saving…' })
    await expect.element(saving).toBeVisible()
    saving.element().dispatchEvent(new MouseEvent('click', { bubbles: true }))
    await typeNext('5')

    releaseImport()
    await saved((values) => values.length > 0)
    expect(savedWith).toHaveLength(1)
    expect(imports()).toHaveLength(1)
    expect(onDirtyChange).not.toHaveBeenCalledWith(false)
    await expect.element(save()).toBeEnabled()
    await expect
        .element(page.getByText('Saved', { exact: true }))
        .not.toBeInTheDocument()
})

test('a contribution can send a scheduled event and a skipped event', async () => {
    const { bodies } = await renderVisit(
        { events: { [CHILD]: [savedChildVisit, scheduledFollowUp] } },
        {
            children: parts(
                <Part
                    send={({ typed }) => ({
                        events: [
                            {
                                ...booked('2026-11-20', SCHEDULED),
                                status: 'SKIPPED',
                            },
                            booked(typed),
                        ],
                    })}
                />
            ),
        }
    )
    await loaded()
    await typeNext('2026-12-01')
    await userEvent.click(save())

    await expect.poll(() => bodies()).toHaveLength(1)
    expect(
        bodies()[0]?.events.map(({ event, status, occurredAt }) => [
            event,
            status,
            occurredAt,
        ])
    ).toEqual([
        [SCHEDULED, 'SKIPPED', undefined],
        [NEXT, 'SCHEDULE', undefined],
    ])
})

test('a new form whose rules fail to load holds the save back, and nothing is sent', async () => {
    const { imports } = await renderVisit(
        { rulesFail: true },
        {
            children: parts(
                <Part
                    send={({ enrollments, typed }) => ({
                        events: [
                            {
                                ...booked(typed),
                                program: MALARIA,
                                programStage: MALARIA_REVIEW,
                                enrollment:
                                    enrollments.get(MALARIA)?.enrollmentId,
                            },
                        ],
                    })}
                />
            ),
        }
    )
    await loaded()
    await addForm(/^Malaria test/)
    const malaria = formOf(MALARIA_FORM)
    await expect
        .element(malaria.getByRole('alert'))
        .toHaveTextContent(
            "Program rules didn't load, so the form is read-only"
        )
    await userEvent.fill(
        malaria.getByRole('textbox', { name: 'Incident date' }),
        '2026-11-10'
    )
    await userEvent.fill(malaria.getByRole('textbox', { name: 'Phone' }), '555')
    await userEvent.keyboard('{Tab}')
    await userEvent.click(malaria.getByRole('radio', { name: 'Female' }))
    expect(read().enrollments[MALARIA]).toMatchObject({ starting: true })
    await typeNext('2026-12-01')
    await userEvent.click(save())

    await expect
        .element(
            page
                .getByRole('heading', { level: 2, name: MALARIA_FORM })
                .getByRole('button')
        )
        .toHaveFocus()
    await expect
        .element(
            page
                .getByRole('alert')
                .filter({ hasText: 'Fix these forms before saving' })
        )
        .toHaveTextContent(MALARIA_FORM)
    expect(imports()).toEqual([])
})

test('a stored form whose rules fail to load sends nothing and holds nothing back', async () => {
    const { imports } = await renderVisit(
        { rulesFail: true, events: { [CHILD]: [savedChildVisit] } },
        { children: parts(null) }
    )
    await loaded()
    await userEvent.click(
        page.getByRole('button', { name: `Edit ${CHILD_FORM}` })
    )
    await expect
        .element(formOf(CHILD_FORM).getByRole('alert'))
        .toHaveTextContent(
            "Program rules didn't load, so the form is read-only"
        )
    await userEvent.click(save())
    await expect.poll(() => liveRegion().textContent).toBe('Nothing to save')
    expect(
        page.getByRole('alert').filter({ hasText: 'Fix these forms' }).query()
    ).toBeNull()
    expect(imports()).toEqual([])
})
