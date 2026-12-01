import { page, userEvent } from 'vitest/browser'
import { render } from 'vitest-browser-react'
import { liveRegion } from '../../../test/liveRegion'
import {
    CHILD_VISIT,
    CHILD_VISIT_RULES,
    CHILD_VISIT_VARIABLES,
    childVisitProgram,
    SAVED_VISIT,
} from '../test/childVisit'
import { editable, serve } from '../test/serve'
import { useEventFormController } from '../hooks/useEventFormController'
import type { EventFormController } from '../hooks/useEventFormController'
import { unplacedErrors } from '../lib/importReport'
import { eventPayload } from '../lib/payload'
import { EventForm } from './EventForm'
import { EventFormActions } from './EventFormActions'
import { EventFormFields } from './EventFormFields'
import type { EventFormProps } from './EventForm'

const weight = () => page.getByRole('textbox', { name: 'Weight (kg)' })

/** The form with its controller exposed, on a fake server; the host's own button collects. */
const renderControlled = async (
    props: Partial<EventFormProps> = {},
    served: Partial<Parameters<typeof serve>[0]> = {},
    entered = true
) => {
    const server = serve({
        program: childVisitProgram(),
        rules: CHILD_VISIT_RULES,
        variables: CHILD_VISIT_VARIABLES,
        event: SAVED_VISIT,
        ...served,
    })
    let held: EventFormController | undefined
    const Host = () => {
        const made = useEventFormController()
        held = made
        return (
            <EventForm
                programId={CHILD_VISIT.programId}
                programStageId={CHILD_VISIT.stageId}
                orgUnitId={CHILD_VISIT.orgUnitId}
                blame="off"
                controller={made}
                {...props}
            />
        )
    }
    await render(<Host />, { wrapper: server.wrapper })
    if (entered) {
        await editable()
    } else {
        await expect.element(weight()).toBeVisible()
    }
    const controller = () => {
        if (held === undefined) {
            throw new Error('no controller')
        }
        return held
    }
    return { ...server, controller }
}

const typeWeight = async (text: string) => {
    await userEvent.click(weight())
    await userEvent.keyboard(text)
    // Leaving the field commits it.
    await userEvent.click(
        page.getByRole('textbox', { name: 'Temperature (°C)' })
    )
}

test('collect returns the same event Save would send, and sends nothing', async () => {
    const { controller, to } = await renderControlled({
        occurredAt: '2026-11-12',
    })
    await typeWeight('12')
    const collected = controller().collect()
    if (!collected.ok) {
        throw new Error('collect was refused')
    }
    expect(collected.event).toEqual(
        eventPayload({
            eventId: collected.eventId,
            programId: CHILD_VISIT.programId,
            programStageId: CHILD_VISIT.stageId,
            orgUnitId: CHILD_VISIT.orgUnitId,
            eventDate: '2026-11-12',
            status: 'ACTIVE',
            effective: {
                labWeight01: '12',
                labDoseMg01: '24',
                labDailyMg1: '96',
            },
            opened: {},
        }).events[0]
    )
    expect(collected.warnings).toEqual([])
    expect(to('tracker')).toHaveLength(0)
})

test('collect shows field errors and returns not ok when a mandatory field is empty', async () => {
    const { controller, to } = await renderControlled({
        occurredAt: '2026-11-12',
    })
    expect(controller().collect()).toEqual({ ok: false, reason: 'blocked' })
    await expect
        .element(page.getByRole('alert').filter({ hasText: 'Required' }))
        .toBeVisible()
    // The host puts focus: of several forms, only the one it chooses takes it.
    expect(document.activeElement).not.toBe(weight().element())
    controller().focusFirstError()
    await expect.element(weight()).toHaveFocus()
    expect(to('tracker')).toHaveLength(0)
})

test("collect('COMPLETED') sets the status and returns the warnings instead of opening a dialog", async () => {
    const { controller } = await renderControlled({ occurredAt: '2026-11-12' })
    await typeWeight('120')
    const collected = controller().collect('COMPLETED')
    if (!collected.ok) {
        throw new Error('collect was refused')
    }
    expect(collected.event?.status).toBe('COMPLETED')
    expect(collected.warnings).toEqual([
        'Weight (kg): Check the weight: over 100 kg for a child',
    ])
    expect(page.getByRole('alertdialog').elements()).toHaveLength(0)
})

test('changed is false for an untouched stored event and true for a new one', async () => {
    const stored = await renderControlled({ eventId: CHILD_VISIT.eventId })
    const untouched = stored.controller().collect()
    expect(untouched).toMatchObject({ ok: true, changed: false })
    await userEvent.clear(
        page.getByRole('textbox', { name: 'Temperature (°C)' })
    )
    await userEvent.click(weight())
    expect(stored.controller().collect()).toMatchObject({ changed: true })
})

test("collect('COMPLETED') on a saved unchanged form is changed", async () => {
    const stored = await renderControlled({ eventId: CHILD_VISIT.eventId })
    expect(stored.controller().collect('COMPLETED')).toMatchObject({
        ok: true,
        changed: true,
        event: { status: 'COMPLETED' },
    })
    expect(stored.controller().collect()).toMatchObject({ changed: false })
})

test("collect('COMPLETED') after a Save of an unchanged form is changed", async () => {
    const { controller } = await renderControlled({ occurredAt: '2026-11-12' })
    await typeWeight('12')
    controller().collect()
    controller().markSaved()
    expect(controller().collect()).toMatchObject({ ok: true, changed: false })
    expect(controller().collect('COMPLETED')).toMatchObject({
        ok: true,
        changed: true,
    })
})

test('a Save of a scheduled event is not changed by its status alone, which is sent as ACTIVE', async () => {
    const { controller } = await renderControlled(
        { eventId: CHILD_VISIT.eventId },
        {
            event: { ...SAVED_VISIT, status: 'SCHEDULE' },
        }
    )
    expect(controller().collect()).toMatchObject({
        ok: true,
        changed: false,
        event: { status: 'ACTIVE' },
    })
})

test('changed is true for an event not saved yet', async () => {
    const { controller } = await renderControlled({ occurredAt: '2026-11-12' })
    await typeWeight('12')
    expect(controller().collect()).toMatchObject({ ok: true, changed: true })
})

test('a new event is created under newEventId', async () => {
    const { controller } = await renderControlled({
        occurredAt: '2026-11-12',
        newEventId: 'evGivenId01',
    })
    await typeWeight('12')
    expect(controller().collect()).toMatchObject({
        ok: true,
        eventId: 'evGivenId01',
        event: { event: 'evGivenId01' },
    })
})

test('placeReport puts an error on its field, and collect clears it', async () => {
    const { controller } = await renderControlled({ occurredAt: '2026-11-12' })
    await typeWeight('12')
    const collected = controller().collect()
    if (!collected.ok) {
        throw new Error('collect was refused')
    }
    controller().placeReport({
        status: 'ERROR',
        validationReport: {
            errorReports: [
                {
                    errorCode: 'E1302',
                    message: 'Weight is not valid',
                    args: ['labWeight01'],
                    uid: collected.eventId,
                },
            ],
        },
    })
    await expect
        .element(weight())
        .toHaveAccessibleDescription(/Weight is not valid/)
    controller().collect()
    await expect
        .element(weight())
        .not.toHaveAccessibleDescription(/Weight is not valid/)
})

test('in one import each form gets only the errors of its own event', async () => {
    const server = serve({
        program: childVisitProgram(),
        rules: CHILD_VISIT_RULES,
        variables: CHILD_VISIT_VARIABLES,
        event: SAVED_VISIT,
    })
    let first: EventFormController | undefined
    let second: EventFormController | undefined
    const Host = () => {
        const one = useEventFormController()
        const two = useEventFormController()
        first = one
        second = two
        return (
            <>
                <EventForm
                    programId={CHILD_VISIT.programId}
                    programStageId={CHILD_VISIT.stageId}
                    orgUnitId={CHILD_VISIT.orgUnitId}
                    eventId={CHILD_VISIT.eventId}
                    blame="off"
                    controller={one}
                />
                <EventForm
                    programId={CHILD_VISIT.programId}
                    programStageId={CHILD_VISIT.stageId}
                    orgUnitId={CHILD_VISIT.orgUnitId}
                    occurredAt="2026-11-12"
                    blame="off"
                    controller={two}
                />
            </>
        )
    }
    await render(<Host />, { wrapper: server.wrapper })
    await expect
        .element(weight().nth(0), { timeout: 10_000 })
        .not.toHaveAttribute('readonly')
    await expect.element(weight().nth(1)).not.toHaveAttribute('readonly')
    const report = {
        status: 'ERROR',
        validationReport: {
            errorReports: [
                {
                    errorCode: 'E1302',
                    message: 'Weight is not valid',
                    args: ['labWeight01'],
                    uid: CHILD_VISIT.eventId,
                },
                {
                    errorCode: 'E1070',
                    message: 'Enrollment is not open',
                    uid: 'labEnrol001',
                },
            ],
        },
    }
    first?.placeReport(report)
    second?.placeReport(report)
    await expect
        .element(weight().nth(0))
        .toHaveAccessibleDescription(/Weight is not valid/)
    await expect
        .element(weight().nth(1))
        .not.toHaveAccessibleDescription(/Weight is not valid/)
    expect(
        unplacedErrors(report, [CHILD_VISIT.eventId]).map(({ uid }) => uid)
    ).toEqual(['labEnrol001'])
})

test("a refusal no field owns is said under its own form, and nothing under the other's", async () => {
    const server = serve({
        program: childVisitProgram(),
        rules: CHILD_VISIT_RULES,
        variables: CHILD_VISIT_VARIABLES,
        event: SAVED_VISIT,
    })
    let first: EventFormController | undefined
    let second: EventFormController | undefined
    const Host = () => {
        const one = useEventFormController()
        const two = useEventFormController()
        first = one
        second = two
        return (
            <>
                <section aria-label="Refused">
                    <EventForm
                        programId={CHILD_VISIT.programId}
                        programStageId={CHILD_VISIT.stageId}
                        orgUnitId={CHILD_VISIT.orgUnitId}
                        eventId={CHILD_VISIT.eventId}
                        blame="off"
                        controller={one}
                    />
                </section>
                <section aria-label="Kept">
                    <EventForm
                        programId={CHILD_VISIT.programId}
                        programStageId={CHILD_VISIT.stageId}
                        orgUnitId={CHILD_VISIT.orgUnitId}
                        occurredAt="2026-11-12"
                        blame="off"
                        controller={two}
                    />
                </section>
            </>
        )
    }
    await render(<Host />, { wrapper: server.wrapper })
    await expect
        .element(weight().nth(0), { timeout: 10_000 })
        .not.toHaveAttribute('readonly')
    await expect.element(weight().nth(1)).not.toHaveAttribute('readonly')
    const report = {
        status: 'ERROR',
        validationReport: {
            errorReports: [
                {
                    errorCode: 'E1000',
                    message: 'The period is closed',
                    uid: CHILD_VISIT.eventId,
                },
            ],
        },
    }
    first?.placeReport(report)
    second?.placeReport(report)
    const refused = page.getByRole('region', { name: 'Refused' })
    await expect
        .element(refused.getByRole('alert').filter({ hasText: "Didn't save" }))
        .toHaveTextContent('The period is closed')
    expect(
        page
            .getByRole('region', { name: 'Kept' })
            .getByRole('alert')
            .filter({ hasText: "Didn't save" })
            .query()
    ).toBeNull()
})

test('an edit made while the import is in flight stays unsaved after markSaved', async () => {
    const { controller } = await renderControlled({ occurredAt: '2026-11-12' })
    await typeWeight('12')
    expect(controller().collect()).toMatchObject({ ok: true })
    await userEvent.click(weight())
    await userEvent.keyboard('5')
    await userEvent.click(
        page.getByRole('textbox', { name: 'Temperature (°C)' })
    )
    controller().markSaved()
    expect(controller().collect()).toMatchObject({ ok: true, changed: true })
})

test('markSaved without a good collect does nothing, and a refused collect forgets the last one', async () => {
    const onDirtyChange = vi.fn()
    const { controller } = await renderControlled({
        occurredAt: '2026-11-12',
        onDirtyChange,
    })
    await typeWeight('12')
    controller().markSaved()
    expect(controller().collect()).toMatchObject({ ok: true, changed: true })
    // A second collect replaces the first; a refused one leaves nothing to mark.
    controller().collect()
    await userEvent.clear(weight())
    await userEvent.click(
        page.getByRole('textbox', { name: 'Temperature (°C)' })
    )
    expect(controller().collect()).toEqual({ ok: false, reason: 'blocked' })
    controller().markSaved()
    expect(controller().collect()).toEqual({ ok: false, reason: 'blocked' })
    await typeWeight('12')
    expect(controller().collect()).toMatchObject({ ok: true, changed: true })
})

test('a form nothing can be entered in has nothing to send, and does not block the others', async () => {
    const { controller } = await renderControlled(
        { eventId: CHILD_VISIT.eventId },
        {
            program: childVisitProgram({ blockEntryForm: true }),
            event: { ...SAVED_VISIT, status: 'COMPLETED' },
        },
        false
    )
    expect(controller().collect()).toEqual({
        ok: true,
        eventId: CHILD_VISIT.eventId,
        changed: false,
        warnings: [],
    })
})

test('under a controller the form shows no Save, Complete or Reopen', async () => {
    const { to } = await renderControlled(
        {
            eventId: CHILD_VISIT.eventId,
            children: (
                <>
                    <EventFormFields />
                    <EventFormActions />
                </>
            ),
        },
        {
            event: { ...SAVED_VISIT, status: 'COMPLETED' },
            authorities: ['F_UNCOMPLETE_EVENT'],
        }
    )
    for (const name of [/^Save/, /^Complete/, /^Reopen/]) {
        expect(page.getByRole('button', { name }).elements()).toHaveLength(0)
    }
    expect(to('tracker')).toHaveLength(0)
})

test('markSaved clears dirty, announces nothing and leaves onSaved to the host', async () => {
    const onDirtyChange = vi.fn()
    const onSaved = vi.fn()
    const { controller } = await renderControlled({
        occurredAt: '2026-11-12',
        onDirtyChange,
        onSaved,
    })
    await typeWeight('12')
    await expect.poll(() => onDirtyChange.mock.calls).toEqual([[true]])
    controller().collect()
    controller().markSaved()
    await expect.poll(() => onDirtyChange.mock.calls).toEqual([[true], [false]])
    // Past the announcer's turn: it empties the region, then writes what it says.
    await new Promise((resolve) => setTimeout(resolve, 400))
    expect(liveRegion().textContent).not.toContain('Saved')
    expect(onSaved).not.toHaveBeenCalled()
    expect(controller().collect()).toMatchObject({ ok: true, changed: false })
})

test('collect on a controller no form is bound to is not ok', async () => {
    let unbound: EventFormController | undefined
    const Lonely = () => {
        const made = useEventFormController()
        unbound = made
        return null
    }
    await render(<Lonely />)
    expect(unbound?.collect()).toEqual({ ok: false, reason: 'unbound' })
})

test('occurredAt from the host replaces the date field and is what the payload carries', async () => {
    const { controller } = await renderControlled({ occurredAt: '2026-11-12' })
    expect(
        page.getByRole('textbox', { name: 'Visit date' }).elements()
    ).toHaveLength(0)
    await typeWeight('12')
    const collected = controller().collect()
    expect(collected).toMatchObject({
        ok: true,
        event: { occurredAt: '2026-11-12' },
    })
})

test('a stored event given its own day keeps its stored time, with no date field', async () => {
    const { controller } = await renderControlled({
        eventId: CHILD_VISIT.eventId,
        occurredAt: '2026-11-02',
    })
    await expect
        .element(page.getByRole('textbox', { name: 'Weight (kg)' }))
        .toBeVisible()
    expect(
        page.getByRole('textbox', { name: 'Visit date' }).elements()
    ).toHaveLength(0)
    expect(controller().collect()).toMatchObject({
        ok: true,
        event: { occurredAt: SAVED_VISIT.occurredAt },
    })
})

test("a stored event given another day carries the host's day", async () => {
    const { controller } = await renderControlled({
        eventId: CHILD_VISIT.eventId,
        occurredAt: '2026-11-12',
    })
    await expect
        .element(page.getByRole('textbox', { name: 'Weight (kg)' }))
        .toBeVisible()
    expect(controller().collect()).toMatchObject({
        ok: true,
        event: { occurredAt: '2026-11-12' },
    })
})

test("a scheduled event takes the host's date, with no date field", async () => {
    const { controller } = await renderControlled(
        { eventId: CHILD_VISIT.eventId, occurredAt: '2026-11-12' },
        {
            event: {
                ...SAVED_VISIT,
                occurredAt: undefined,
                status: 'SCHEDULE',
                dataValues: [],
            },
        }
    )
    expect(
        page.getByRole('textbox', { name: 'Visit date' }).elements()
    ).toHaveLength(0)
    await typeWeight('12')
    expect(controller().collect()).toMatchObject({
        ok: true,
        event: { occurredAt: '2026-11-12' },
    })
})

const ENROLMENT_RULES = {
    programRules: [
        {
            id: 'labRuleEnrl1',
            name: 'Enrolled in October',
            condition:
                'd2:daysBetween(V{enrollment_date}, V{event_date}) == 42',
            priority: 1,
            programRuleActions: [
                {
                    id: 'labActnEnrl1',
                    programRuleActionType: 'DISPLAYTEXT',
                    location: 'feedback',
                    content: 'Enrolled on the first of October',
                    displayContent: 'Enrolled on the first of October',
                },
            ],
        },
    ],
}

test('newEnrollment is used for the payload and for the rules run, and nothing fetches it', async () => {
    const { controller, requests } = await renderControlled(
        {
            occurredAt: '2026-11-12',
            newEnrollment: {
                enrollment: 'labNewEnrl1',
                enrolledAt: '2026-10-01',
                occurredAt: '2026-10-01',
            },
        },
        { rules: ENROLMENT_RULES }
    )
    await expect
        .element(page.getByText('Enrolled on the first of October'))
        .toBeVisible()
    await typeWeight('12')
    expect(controller().collect()).toMatchObject({
        ok: true,
        event: { enrollment: 'labNewEnrl1' },
    })
    expect(
        requests.filter(({ resource }) => resource.includes('enrollment'))
    ).toEqual([])
})
