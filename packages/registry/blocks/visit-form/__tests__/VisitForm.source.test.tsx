import { Component, useState } from 'react'
import type { ReactNode } from 'react'
import { page, userEvent } from 'vitest/browser'
import type {
    VisitAskProblem,
    VisitEntry,
    VisitSaveRequest,
    VisitSaveResult,
    VisitSource,
} from '../source/types'
import { useVisitFormEvents } from '../ui/contributions'
import { VisitFormAdd } from '../ui/VisitFormAdd'
import { VisitFormFeedback } from '../ui/VisitFormFeedback'
import { VisitFormForms } from '../ui/VisitFormForms'
import { VisitFormActions } from '../ui/VisitFormActions'
import { VisitFormNext } from '../ui/VisitFormNext'
import { VisitFormStatus } from '../ui/VisitFormStatus'
import {
    CHILD,
    CHILD_ENROLMENT,
    CHILD_VISIT,
    editable,
    formOf,
    renderVisit,
} from './serve'
import { save, weigh } from './parts'

const KEY = 'evSource001'
const FORM = 'Weighing · Under-fives'
const NOTICE = 'Read from the clinic book'

/** A source of one open form, one more to add, and one ask with one field. */
const sourceOf = (
    saveVisit: (request: VisitSaveRequest) => Promise<VisitSaveResult>,
    addForm: (id: string) => string | undefined
): VisitSource<string> => ({
    useLoad: () => ({ status: 'ready', loaded: 'book', notice: NOTICE }),
    useSession: ({ trackedEntityId, orgUnitId }) => {
        const [phone, setPhone] = useState('')
        const entry: VisitEntry = {
            key: KEY,
            title: 'Weighing',
            context: 'Under-fives',
            programId: CHILD,
            programStageId: CHILD_VISIT,
            trackedEntityId,
            orgUnitId,
            enrollmentId: CHILD_ENROLMENT,
            saved: false,
            open: true,
        }
        const lacking = (): VisitAskProblem[] =>
            phone === '' ? [{ askId: 'contact', fieldId: 'phone' }] : []
        return {
            settings: { calendar: 'gregorian', dateFormat: 'YYYY-MM-DD' },
            entries: [entry],
            addable: [{ id: 'other', title: 'Measles dose', context: 'Shots' }],
            add: addForm,
            addScheduled: () => undefined,
            addStage: () => undefined,
            remove: () => {},
            open: () => {},
            asks: [
                {
                    id: 'contact',
                    entryKeys: [KEY],
                    caption: 'Before saving',
                    fields: [
                        {
                            id: 'phone',
                            label: 'Phone number',
                            valueType: 'TEXT',
                            value: phone,
                        },
                    ],
                },
            ],
            answer: (_ask, _field, value) => setPhone(value),
            begin: lacking,
            lacking,
            save: saveVisit,
        }
    },
})

const parts = (
    <>
        <VisitFormForms />
        <VisitFormAdd />
        <VisitFormFeedback />
        <VisitFormActions>
            <VisitFormStatus />
            <VisitFormNext />
        </VisitFormActions>
    </>
)

test("the page shows the source's notice, forms and add menu", async () => {
    const add = vi.fn((_id: string) => undefined)
    await renderVisit({}, { source: sourceOf(vi.fn(), add), children: parts })
    await expect.element(page.getByText(NOTICE)).toBeVisible()
    await expect
        .element(page.getByRole('button', { name: FORM, exact: true }))
        .toBeVisible()

    await userEvent.click(page.getByRole('button', { name: 'Add a form' }))
    await userEvent.click(
        page
            .getByRole('listitem')
            .getByRole('button', { name: /^Measles dose/ })
    )
    expect(add).toHaveBeenCalledWith('other')
})

test("Save waits for the ask, then hands the form's event to the source", async () => {
    const saveVisit = vi.fn(
        async (_request: VisitSaveRequest): Promise<VisitSaveResult> => ({
            ok: true,
            eventIds: [KEY],
            enrollmentIds: [],
        })
    )
    const { imports } = await renderVisit(
        {},
        { source: sourceOf(saveVisit, () => undefined), children: parts }
    )
    await weigh(FORM, '12')
    await userEvent.click(save())
    await expect
        .element(formOf(FORM).getByRole('textbox', { name: 'Phone number' }))
        .toHaveFocus()
    expect(saveVisit).not.toHaveBeenCalled()

    await userEvent.fill(
        formOf(FORM).getByRole('textbox', { name: 'Phone number' }),
        '555'
    )
    await userEvent.keyboard('{Tab}')
    await userEvent.click(save())
    await expect.poll(() => saveVisit.mock.calls).toHaveLength(1)
    expect(saveVisit.mock.calls[0]?.[0].forms).toEqual([
        { key: KEY, event: expect.objectContaining({ event: KEY }) },
    ])
    expect(imports()).toEqual([])
})

test('a refusal from the source says what it says and names the form', async () => {
    const saveVisit = vi.fn(async (): Promise<VisitSaveResult> => ({
        ok: false,
        forms: new Map(),
        parts: [],
        keys: [KEY],
        lines: ['No room'],
    }))
    await renderVisit(
        {},
        { source: sourceOf(saveVisit, () => undefined), children: parts }
    )
    await editable(FORM)
    await userEvent.fill(
        formOf(FORM).getByRole('textbox', { name: 'Phone number' }),
        '555'
    )
    await weigh(FORM, '12')
    await userEvent.click(save())
    const alert = page.getByRole('alert').filter({ hasText: "Didn't save" })
    await expect.element(alert).toHaveTextContent('No room')
    await expect
        .element(alert.getByRole('button', { name: FORM }))
        .toBeVisible()
})

class Caught extends Component<
    { children: ReactNode },
    { message: string | undefined }
> {
    state = { message: undefined }
    static getDerivedStateFromError(error: Error) {
        return { message: error.message }
    }
    render() {
        return this.state.message === undefined ? (
            this.props.children
        ) : (
            <p>{this.state.message}</p>
        )
    }
}

const Reader = () => {
    useVisitFormEvents()
    return null
}

test('a part that reads the visit throws under a source with nothing to read', async () => {
    await renderVisit(
        {},
        {
            source: sourceOf(vi.fn(), () => undefined),
            children: (
                <Caught>
                    <Reader />
                </Caught>
            ),
        }
    )
    await expect
        .element(
            page.getByText(
                "This visit's source gives nothing to read: its session has no reads"
            )
        )
        .toBeVisible()
})
