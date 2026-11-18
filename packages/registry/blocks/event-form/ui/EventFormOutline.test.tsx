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

/**
 * The observers the outline makes, newest last. The browser's own would follow this page's real scrolling; this one
 * says which headings have passed the top only when a test does.
 */
class StubObserver implements IntersectionObserver {
    static made: StubObserver[] = []
    root = null
    rootMargin = ''
    scrollMargin = ''
    thresholds = []
    targets: Element[] = []
    callback: IntersectionObserverCallback
    constructor(callback: IntersectionObserverCallback) {
        this.callback = callback
        StubObserver.made.push(this)
    }
    observe(target: Element) {
        this.targets.push(target)
    }
    unobserve() {}
    disconnect() {
        this.targets = []
    }
    takeRecords() {
        return []
    }
}

beforeEach(() => {
    StubObserver.made = []
    vi.stubGlobal('IntersectionObserver', StubObserver)
})
afterEach(() => {
    vi.unstubAllGlobals()
    vi.restoreAllMocks()
})

/** Scrolled so that the headings up to the one named have passed the top, and the rest have not. */
const scrolledTo = (name: string) => {
    const observer = StubObserver.made.at(-1)
    if (observer === undefined) {
        throw new Error('No observer')
    }
    const at = observer.targets.findIndex(
        (target) => target.textContent === name
    )
    observer.callback(
        observer.targets.map((target, index) => {
            const rect = target.getBoundingClientRect()
            const isIntersecting = index <= at
            return {
                target,
                isIntersecting,
                intersectionRatio: isIntersecting ? 1 : 0,
                boundingClientRect: rect,
                intersectionRect: rect,
                rootBounds: null,
                time: performance.now(),
            }
        }),
        observer
    )
}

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

type Program = ReturnType<typeof childVisitProgram>

/** The Child visit with its stage changed. */
const withStage = (
    change: (stage: Program['programStages'][number]) => void
): Program => {
    const program = childVisitProgram()
    const [stage] = program.programStages
    if (stage === undefined) {
        throw new Error('No stage')
    }
    change(stage)
    return program
}

/** Patient is "Cough" and Follow-up "Diarrhoea", both hidden until the child is referred. */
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
    // Tab goes on into the section.
    await userEvent.keyboard('{Tab}')
    await expect
        .element(page.getByRole('checkbox', { name: 'Convulsions' }))
        .toHaveFocus()
})

test('the section in view is aria-current="location"', async () => {
    await renderForm({}, { children: parts })
    await editable()
    // At the top, before any heading has passed it: the first section.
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
    // Every Assessment question is required.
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
    // A warning and an error on the temperature.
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
    await renderForm(COUGH, { children: parts })
    await editable()
    await userEvent.click(radio('Referred to clinic'))
    await userEvent.click(link('Cough'))
    await expect.element(heading('Cough')).toHaveFocus()
    scrolledTo('Cough')
    await expect
        .element(link('Cough'))
        .toHaveAttribute('aria-current', 'location')

    // Sent home, without moving focus from the heading: Cough and Diarrhoea leave.
    radio('Sent home')
        .element()
        .dispatchEvent(new MouseEvent('click', { bubbles: true }))
    await expect.element(heading('Cough')).not.toBeInTheDocument()
    await expect.element(heading('Assessment')).toHaveFocus()
    // Which shown section is marked depends on where the jump's scroll ended; that one is, is what holds.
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
    // The browser's own observer, over real scrolling.
    vi.unstubAllGlobals()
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
    // Follow-up, the last section, is two fields: its heading cannot reach a third of the way down.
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
    // The browser's own observer, over real scrolling.
    vi.unstubAllGlobals()
    // Follow-up's notes are a section of their own, "Notes", always shown.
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
    // Already at the end, so the jump scrolls nothing: Follow-up is marked for the focus it takes.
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
