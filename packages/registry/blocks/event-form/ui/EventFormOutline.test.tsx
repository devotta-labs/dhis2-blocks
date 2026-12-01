import { page, userEvent } from 'vitest/browser'
import { render } from 'vitest-browser-react'
import {
    CHILD_VISIT,
    CHILD_VISIT_RULES,
    CHILD_VISIT_VARIABLES,
    childVisitProgram,
} from '../test/childVisit'
import { editable, renderForm, serve } from '../test/serve'
import { jumpTo } from '../hooks/useCurrentAnchor'
import { sectionAnchorId } from '../lib/outline'
import type { EventFormOutlineState } from '../lib/outline'
import { EventForm } from './EventForm'
import { EventFormActions } from './EventFormActions'
import { EventFormFields } from './EventFormFields'
import { EventFormOutline } from './EventFormOutline'

afterEach(() => {
    vi.restoreAllMocks()
})

const parts = (
    <>
        <EventFormOutline />
        <EventFormFields />
        <EventFormActions />
    </>
)
const nav = () =>
    page.getByRole('navigation', { name: 'Sections of Child visit' })
const link = (name: string) => nav().getByRole('link', { name, exact: true })
const heading = (name: string) =>
    page.getByRole('heading', { level: 2, name, exact: true })
const radio = (name: string) => page.getByRole('radio', { name, exact: true })

const renderScrolling = async (
    served: Partial<Parameters<typeof serve>[0]> = {}
) => {
    const server = serve({
        program: childVisitProgram(),
        rules: CHILD_VISIT_RULES,
        variables: CHILD_VISIT_VARIABLES,
        ...served,
    })
    await render(
        <div data-testid="scroller" style={{ height: 150, overflowY: 'auto' }}>
            <EventForm
                programId={CHILD_VISIT.programId}
                programStageId={CHILD_VISIT.stageId}
                orgUnitId={CHILD_VISIT.orgUnitId}
                blame="off"
            >
                {parts}
            </EventForm>
            <div style={{ height: 2000 }} />
        </div>,
        { wrapper: server.wrapper }
    )
}

const scrolledTo = (name: string) => {
    const box = page.getByTestId('scroller').element()
    box.scrollTop +=
        heading(name).element().getBoundingClientRect().top -
        box.getBoundingClientRect().top
}

type Program = ReturnType<typeof childVisitProgram>

const withStage = (
    change: (stage: Program['programStages'][number]) => void
) => {
    const program = childVisitProgram()
    const [stage] = program.programStages
    if (stage === undefined) {
        throw new Error('No stage')
    }
    change(stage)
    return program
}

const COUGH = {
    program: withStage((stage) => {
        for (const section of stage.programStageSections) {
            section.displayName =
                { labSecPatnt: 'Cough', labSecFollw: 'Diarrhoea' }[
                    section.id
                ] ?? section.displayName
        }
    }),
    rules: {
        programRules: [
            ...CHILD_VISIT_RULES.programRules,
            {
                id: 'labRule0098',
                name: 'Cough after referral',
                displayName: 'Cough after referral',
                condition: "!d2:hasValue(#{outcome}) || #{outcome} == 'HOME'",
                programRuleActions: [
                    {
                        id: 'labActn0980',
                        programRuleActionType: 'HIDESECTION',
                        programStageSection: { id: 'labSecPatnt' },
                    },
                ],
            },
        ],
    },
}

test('a nav named Sections of <stage> lists the shown named sections in order, as links to their headings', async () => {
    const onOutlineChange = vi.fn<(outline: EventFormOutlineState) => void>()
    await renderForm({}, { children: parts, onOutlineChange })
    await editable()
    await expect.element(nav()).toBeVisible()
    const links = nav().getByRole('link').elements()
    expect(links.map((each) => each.firstChild?.textContent)).toEqual([
        'Measurements',
        'Patient',
        'Assessment',
    ])
    const formId = onOutlineChange.mock.lastCall?.[0].formId ?? ''
    expect(links.map((each) => each.getAttribute('href'))).toEqual(
        ['labSecMeas1', 'labSecPatnt', 'labSecAsses'].map(
            (id) => `#${sectionAnchorId(formId, id)}`
        )
    )
})

test('pressing a link scrolls smoothly to its heading and focuses it', async () => {
    const scroll = vi.spyOn(Element.prototype, 'scrollIntoView')
    await renderForm({}, { children: parts })
    await editable()
    await userEvent.click(link('Assessment'))
    await expect.element(heading('Assessment')).toHaveFocus()
    expect(scroll).toHaveBeenCalledWith({ behavior: 'smooth', block: 'start' })
    expect(scroll.mock.contexts).toEqual([heading('Assessment').element()])
    await userEvent.keyboard('{Tab}')
    await expect
        .element(page.getByRole('checkbox', { name: 'Convulsions' }))
        .toHaveFocus()
})

test('the section in view is aria-current="location"', async () => {
    await renderScrolling()
    await editable()
    await expect
        .element(link('Measurements 1 left'))
        .toHaveAttribute('aria-current', 'location')
    scrolledTo('Patient')
    await expect
        .element(link('Patient'))
        .toHaveAttribute('aria-current', 'location')
    await expect
        .element(link('Measurements 1 left'))
        .not.toHaveAttribute('aria-current')
    await expect.element(link('Assessment')).not.toHaveAttribute('aria-current')
    scrolledTo('Assessment')
    await expect
        .element(link('Assessment'))
        .toHaveAttribute('aria-current', 'location')
})

test('badges count flags and fields left, then say To fix after a held-back Save', async () => {
    const program = withStage((stage) => {
        for (const element of stage.programStageDataElements) {
            element.compulsory ||= [
                'labDanger01',
                'labMalaria1',
                'labOutcome1',
            ].includes(element.dataElement.id)
        }
    })
    await renderForm({ program }, { children: parts })
    await editable()
    await expect.element(link('Assessment 3 left')).toBeVisible()
    await userEvent.click(
        page.getByRole('textbox', { name: 'Temperature (°C)' })
    )
    await userEvent.keyboard('44{Tab}')
    await expect.element(link('Measurements 2 flags 1 left')).toBeVisible()
    await expect.element(link('Patient')).toBeVisible()

    await page.getByRole('button', { name: 'Save' }).click()
    await expect.element(link('Measurements To fix')).toBeVisible()
    await expect.element(link('Assessment To fix')).toBeVisible()
    await expect.element(link('Patient')).toBeVisible()
})

test('hidden sections are named once, not linked, and leave when a rule shows them', async () => {
    await renderForm(COUGH, { children: parts })
    await editable()
    const line = nav().getByText('Cough, Diarrhoea hidden by rules', {
        exact: true,
    })
    await expect.element(line).toBeVisible()
    expect(link('Cough').query()).toBeNull()
    expect(link('Diarrhoea').query()).toBeNull()

    await userEvent.click(radio('Referred to clinic'))
    await expect.element(link('Cough')).toBeVisible()
    await expect.element(link('Diarrhoea')).toBeVisible()
    await expect.element(line).not.toBeInTheDocument()
})

test('a rule hiding the current section moves the mark to a shown one, and focus to the next shown heading', async () => {
    await renderScrolling(COUGH)
    await editable()
    await userEvent.click(radio('Referred to clinic'))
    await userEvent.click(link('Cough'))
    await expect.element(heading('Cough')).toHaveFocus()
    scrolledTo('Cough')
    await expect
        .element(link('Cough'))
        .toHaveAttribute('aria-current', 'location')

    radio('Sent home')
        .element()
        .dispatchEvent(new MouseEvent('click', { bubbles: true }))
    await expect.element(heading('Cough')).not.toBeInTheDocument()
    await expect.element(heading('Assessment')).toHaveFocus()
    await expect
        .poll(() =>
            nav()
                .getByRole('link')
                .elements()
                .filter((a) => a.getAttribute('aria-current') === 'location')
                .map((a) => a.textContent)
        )
        .toHaveLength(1)
    expect(link('Cough').query()).toBeNull()
})

test('long names wrap', async () => {
    const program = withStage((stage) => {
        for (const section of stage.programStageSections) {
            if (section.id === 'labSecMeas1') {
                section.displayName =
                    'Pneumonoultramicroscopicsilicovolcanoconiosis screening measurements taken at this visit, before any treatment is given'
            }
        }
    })
    const server = serve({
        program,
        rules: CHILD_VISIT_RULES,
        variables: CHILD_VISIT_VARIABLES,
    })
    await render(
        <div style={{ width: 360 }}>
            <EventForm
                programId={CHILD_VISIT.programId}
                programStageId={CHILD_VISIT.stageId}
                orgUnitId={CHILD_VISIT.orgUnitId}
                blame="off"
            >
                {parts}
            </EventForm>
        </div>,
        { wrapper: server.wrapper }
    )
    await editable()
    const element = nav().element()
    expect(element.scrollWidth).toBeLessThanOrEqual(element.clientWidth)
    expect(element.clientWidth).toBeLessThanOrEqual(360)
})

test('a jump to a short last section at the end of a scrolling box marks it', async () => {
    const server = serve({
        program: childVisitProgram(),
        rules: CHILD_VISIT_RULES,
        variables: CHILD_VISIT_VARIABLES,
    })
    await render(
        <div style={{ height: 500, overflowY: 'auto' }}>
            <EventForm
                programId={CHILD_VISIT.programId}
                programStageId={CHILD_VISIT.stageId}
                orgUnitId={CHILD_VISIT.orgUnitId}
                blame="off"
            >
                <EventFormOutline />
                <EventFormFields />
            </EventForm>
        </div>,
        { wrapper: server.wrapper }
    )
    await editable()
    await userEvent.click(radio('Referred to clinic'))
    await userEvent.click(link('Follow-up'))
    await expect.element(heading('Follow-up')).toHaveFocus()
    await expect
        .element(link('Follow-up'))
        .toHaveAttribute('aria-current', 'location')
    await userEvent.click(link('Measurements 1 left'))
    await expect
        .element(link('Measurements 1 left'))
        .toHaveAttribute('aria-current', 'location')
})

test('a jump to the second-last of two short sections at the end marks it', async () => {
    const program = withStage((stage) => {
        stage.programStageSections = stage.programStageSections.flatMap(
            (section) =>
                section.id === 'labSecFollw'
                    ? [
                          { ...section, dataElements: [{ id: 'labFollowUp' }] },
                          {
                              id: 'labSecNotes',
                              displayName: 'Notes',
                              dataElements: [{ id: 'labFollowNt' }],
                          },
                      ]
                    : [section]
        )
    })
    const server = serve({
        program,
        rules: CHILD_VISIT_RULES,
        variables: CHILD_VISIT_VARIABLES,
    })
    await render(
        <div style={{ height: 500, overflowY: 'auto' }}>
            <EventForm
                programId={CHILD_VISIT.programId}
                programStageId={CHILD_VISIT.stageId}
                orgUnitId={CHILD_VISIT.orgUnitId}
                blame="off"
            >
                <EventFormOutline />
                <EventFormFields />
            </EventForm>
        </div>,
        { wrapper: server.wrapper }
    )
    await editable()
    await userEvent.click(radio('Referred to clinic'))
    await userEvent.click(link('Notes'))
    await expect
        .element(link('Notes'))
        .toHaveAttribute('aria-current', 'location')
    await userEvent.click(link('Follow-up'))
    await expect.element(heading('Follow-up')).toHaveFocus()
    await expect
        .element(link('Follow-up'))
        .toHaveAttribute('aria-current', 'location')
    await expect.element(link('Notes')).not.toHaveAttribute('aria-current')
})

test('jumpTo gives any element focus, by an id with colons', async () => {
    await render(
        <>
            <p>Before</p>
            <h2 id=":r1:-next-visits">Next visits</h2>
        </>
    )
    jumpTo(':r1:-next-visits')
    const target = page.getByRole('heading', { name: 'Next visits' })
    await expect.element(target).toHaveFocus()
    await expect.element(target).toHaveAttribute('tabindex', '-1')
})
