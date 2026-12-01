import { Component, useState } from 'react'
import type { ReactNode } from 'react'
import { page, userEvent } from 'vitest/browser'
import type {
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
    openAdd,
    renderVisit,
} from './serve'
import { save, weigh } from './parts'
import { recorded } from '../../event-form/test/serve'

const KEY = 'evSource001'
const FORM = 'Weighing · Under-fives'
const NOTICE = 'Read from the clinic book'

type SaveVisit = (request: VisitSaveRequest) => Promise<VisitSaveResult>

const unsaved: SaveVisit = async () => {
    throw new Error('Nothing is saved in this test')
}

const sourceOf = (
    saveVisit: SaveVisit,
    addForm: (id: string) => string | undefined
) =>
    ({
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
            const lacking = () =>
                phone === '' ? [{ askId: 'contact', fieldId: 'phone' }] : []
            return {
                settings: { calendar: 'gregorian', dateFormat: 'YYYY-MM-DD' },
                entries: [entry],
                addable: [
                    { id: 'other', title: 'Measles dose', context: 'Shots' },
                ],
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
    }) satisfies VisitSource<string>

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

test("the page shows the source's notice, forms and add dropdown", async () => {
    const added: string[] = []
    const add = (id: string) => {
        added.push(id)
        return undefined
    }
    await renderVisit({}, { source: sourceOf(unsaved, add), children: parts })
    await expect.element(page.getByText(NOTICE)).toBeVisible()
    await expect
        .element(page.getByRole('button', { name: FORM, exact: true }))
        .toBeVisible()

    await openAdd()
    const measles = page
        .getByRole('group', { name: 'Shots' })
        .getByRole('option', { name: 'Measles dose' })
    await expect.element(measles).toBeVisible()
    await userEvent.click(measles)
    expect(added).toEqual(['other'])
})

test("Save waits for the ask, then hands the form's event to the source", async () => {
    const {
        callback: asked,
        values: requests,
        until: saves,
    } = recorded<VisitSaveRequest>()
    const saveVisit: SaveVisit = async (request) => {
        asked(request)
        return { ok: true, eventIds: [KEY], enrollmentIds: [] }
    }
    const { imports } = await renderVisit(
        {},
        { source: sourceOf(saveVisit, () => undefined), children: parts }
    )
    await weigh(FORM, '12')
    await userEvent.click(save())
    await expect
        .element(formOf(FORM).getByRole('textbox', { name: 'Phone number' }))
        .toHaveFocus()
    expect(requests).toEqual([])

    await userEvent.fill(
        formOf(FORM).getByRole('textbox', { name: 'Phone number' }),
        '555'
    )
    await userEvent.keyboard('{Tab}')
    await userEvent.click(save())
    await saves((values) => values.length > 0)
    expect(requests).toHaveLength(1)
    expect(requests[0]?.forms).toEqual([
        { key: KEY, event: expect.objectContaining({ event: KEY }) },
    ])
    expect(imports()).toEqual([])
})

test('a refusal from the source says what it says and names the form', async () => {
    const saveVisit: SaveVisit = async () => ({
        ok: false,
        forms: new Map(),
        parts: [],
        keys: [KEY],
        lines: ['No room'],
    })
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

test('a save the source throws on says so and leaves Save free to try again', async () => {
    await renderVisit(
        {},
        { source: sourceOf(unsaved, () => undefined), children: parts }
    )
    await editable(FORM)
    await userEvent.fill(
        formOf(FORM).getByRole('textbox', { name: 'Phone number' }),
        '555'
    )
    await weigh(FORM, '12')
    await userEvent.click(save())
    await expect
        .element(page.getByRole('alert').filter({ hasText: "Didn't save" }))
        .toHaveTextContent('The visit could not be sent')
    await expect.element(save()).toHaveTextContent('Save')
    await expect.element(save()).not.toHaveAttribute('data-disabled')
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
            source: sourceOf(unsaved, () => undefined),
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
