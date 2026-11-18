import { useState } from 'react'
import { page, userEvent } from 'vitest/browser'
import { VisitFormActions } from '../ui/VisitFormActions'
import { VisitFormAdd } from '../ui/VisitFormAdd'
import { VisitFormDate } from '../ui/VisitFormDate'
import { VisitFormForms } from '../ui/VisitFormForms'
import { VisitFormOutline } from '../ui/VisitFormOutline'
import type { VisitFormOutlineEntry } from '../ui/VisitFormOutline'
import { CHILD_FORM, FOLLOW_UP_FORM, weigh } from './parts'
import {
    addForm,
    CHILD,
    editable,
    FOLLOW_UP,
    formOf,
    loaded,
    renderVisit,
    SCHEDULED,
    savedChildVisit,
} from './serve'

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

afterEach(() => {
    vi.unstubAllGlobals()
    vi.restoreAllMocks()
})

/** Scrolled so that the headings up to the one named have passed the top, and the rest have not. */
const scrolledTo = (name: string) => {
    const observer = StubObserver.made
        .filter(({ targets }) => targets.some(({ id }) => id === 'host-due'))
        .at(-1)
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

const NUTRITION_FORM = 'Nutrition check · Nutrition'

/** A Follow-up she had here today, already in DHIS2: folded until opened. */
const savedFollowUp = {
    ...savedChildVisit,
    event: 'evSavedFol1',
    programStage: FOLLOW_UP,
}

const BEFORE: VisitFormOutlineEntry[] = [
    { id: 'due', label: 'Due and overdue', targetId: 'host-due', badge: '1' },
]
const AFTER: VisitFormOutlineEntry[] = [
    { id: 'next', label: 'Next visits', targetId: 'host-next' },
]

/** The visit with the host's own headings before and after its forms, and the outline first. */
const visit = (before = BEFORE) => (
    <>
        <VisitFormOutline before={before} after={AFTER} />
        <VisitFormDate />
        <h2 id="host-due">Due and overdue</h2>
        <VisitFormForms />
        <VisitFormAdd />
        <h2 id="host-next">Next visits</h2>
        <VisitFormActions />
    </>
)

const nav = () => page.getByRole('navigation', { name: 'This visit' })
const link = (name: string) => nav().getByRole('link', { name, exact: true })
const toggle = (form: string) =>
    formOf(form).getByRole('button', { name: form, exact: true })
const heading3 = (name: string) =>
    page.getByRole('heading', { level: 3, name, exact: true })

test('a nav named This visit lists before entries, each form, its sections, then after entries, in page order', async () => {
    await renderVisit({}, { addEventId: SCHEDULED, children: visit() })
    await loaded()
    await editable(FOLLOW_UP_FORM)
    await addForm(/^Child visit/)
    await expect.element(link(CHILD_FORM)).toBeVisible()
    await expect.element(link('Measurements 1 left')).toBeVisible()
    const links = nav().getByRole('link').elements()
    expect(links.map((each) => each.firstChild?.textContent)).toEqual([
        'Due and overdue',
        FOLLOW_UP_FORM,
        'Measurements',
        'Remarks',
        // Child visit has no named sections.
        CHILD_FORM,
        'Next visits',
    ])
    expect(links.map((each) => each.getAttribute('href'))).toEqual(
        [
            'host-due',
            toggle(FOLLOW_UP_FORM).element().id,
            heading3('Measurements').element().id,
            heading3('Remarks').element().id,
            toggle(CHILD_FORM).element().id,
            'host-next',
        ].map((id) => `#${id}`)
    )
    // The host's badge beside its label.
    await expect.element(link('Due and overdue 1')).toBeVisible()

    // A jump to a section or a host's heading moves focus there.
    await userEvent.click(link('Remarks'))
    await expect.element(heading3('Remarks')).toHaveFocus()
    await userEvent.click(link('Next visits'))
    await expect
        .element(page.getByRole('heading', { name: 'Next visits' }))
        .toHaveFocus()
})

test('a folded form lists only its heading', async () => {
    await renderVisit(
        { events: { [CHILD]: [savedFollowUp] } },
        { children: visit() }
    )
    await loaded()
    // Saved, so folded until opened.
    await expect.element(link(FOLLOW_UP_FORM)).toBeVisible()
    expect(link('Measurements').query()).toBeNull()

    await userEvent.click(toggle(FOLLOW_UP_FORM))
    await editable(FOLLOW_UP_FORM)
    await expect.element(link('Measurements')).toBeVisible()
    // Folded by the user, with the form still on the page.
    await userEvent.click(toggle(FOLLOW_UP_FORM))
    await expect.element(link('Measurements')).not.toBeInTheDocument()
    expect(link('Remarks').query()).toBeNull()
    await expect.element(link(FOLLOW_UP_FORM)).toBeVisible()
})

test('a jump to a folded form unfolds it and focuses its heading', async () => {
    const scroll = vi.spyOn(Element.prototype, 'scrollIntoView')
    await renderVisit(
        { events: { [CHILD]: [savedFollowUp] } },
        { children: visit() }
    )
    await loaded()
    await userEvent.click(link(FOLLOW_UP_FORM))
    await expect.element(toggle(FOLLOW_UP_FORM)).toHaveFocus()
    await expect
        .element(toggle(FOLLOW_UP_FORM))
        .toHaveAttribute('aria-expanded', 'true')
    expect(scroll).toHaveBeenLastCalledWith({
        behavior: 'smooth',
        block: 'start',
    })
    expect(scroll.mock.contexts.at(-1)).toBe(toggle(FOLLOW_UP_FORM).element())
    await editable(FOLLOW_UP_FORM)
    await expect.element(link('Measurements')).toBeVisible()

    // Folded by the user, then jumped to again.
    await userEvent.click(toggle(FOLLOW_UP_FORM))
    await expect.element(link('Measurements')).not.toBeInTheDocument()
    await userEvent.click(link(FOLLOW_UP_FORM))
    await expect.element(toggle(FOLLOW_UP_FORM)).toHaveFocus()
    await expect
        .element(toggle(FOLLOW_UP_FORM))
        .toHaveAttribute('aria-expanded', 'true')
    await expect.element(link('Measurements')).toBeVisible()
})

test('badges and hidden-section lines as in EventFormOutline', async () => {
    await renderVisit(
        { sectionRules: true },
        { addEventId: SCHEDULED, children: visit() }
    )
    await loaded()
    await editable(FOLLOW_UP_FORM)
    // Remarks hide until she is weighed.
    const line = nav().getByText('Remarks hidden by rules', { exact: true })
    await expect.element(link('Measurements 1 left')).toBeVisible()
    await expect.element(line).toBeVisible()
    expect(link('Remarks').query()).toBeNull()

    await userEvent.click(page.getByRole('button', { name: 'Save' }))
    await expect.element(link('Measurements To fix')).toBeVisible()

    await weigh(FOLLOW_UP_FORM, '120')
    await expect.element(link('Remarks')).toBeVisible()
    await expect.element(line).not.toBeInTheDocument()
    await userEvent.click(page.getByRole('button', { name: 'Save' }))
    await expect.element(link('Measurements 1 flag')).toBeVisible()
})

test('a section with no fields is neither listed nor named hidden by rules', async () => {
    await renderVisit({}, { addEventId: SCHEDULED, children: visit() })
    await loaded()
    await editable(FOLLOW_UP_FORM)
    await expect.element(link('Remarks')).toBeVisible()
    expect(link('Referral').query()).toBeNull()
    expect(
        nav()
            .getByText(/hidden by rules/)
            .query()
    ).toBeNull()
})

test('the current entry follows scroll across forms and host entries', async () => {
    StubObserver.made = []
    vi.stubGlobal('IntersectionObserver', StubObserver)
    await renderVisit({}, { addEventId: SCHEDULED, children: visit() })
    await loaded()
    await editable(FOLLOW_UP_FORM)
    await addForm(/^Child visit/)
    await expect.element(link(CHILD_FORM)).toBeVisible()
    await expect.element(link('Measurements 1 left')).toBeVisible()
    // At the top: the first entry.
    await expect
        .element(link('Due and overdue 1'))
        .toHaveAttribute('aria-current', 'location')
    for (const [target, name] of [
        [FOLLOW_UP_FORM, FOLLOW_UP_FORM],
        ['Measurements', 'Measurements 1 left'],
        [CHILD_FORM, CHILD_FORM],
        ['Next visits', 'Next visits'],
    ] as const) {
        scrolledTo(target)
        await expect
            .element(link(name))
            .toHaveAttribute('aria-current', 'location')
        expect(
            nav()
                .getByRole('link')
                .elements()
                .filter((each) => each.hasAttribute('aria-current'))
        ).toHaveLength(1)
    }
})

/** A host's Next visits, whose heading shows only once asked, as one shows once its query answers. */
const LaterNextVisits = () => {
    const [shown, setShown] = useState(false)
    return shown ? (
        <h2 id="host-next">Next visits</h2>
    ) : (
        <button type="button" onClick={() => setShown(true)}>
            Show next visits
        </button>
    )
}

test('a host entry whose heading renders later becomes current when scrolled to', async () => {
    StubObserver.made = []
    vi.stubGlobal('IntersectionObserver', StubObserver)
    await renderVisit(
        {},
        {
            addEventId: SCHEDULED,
            children: (
                <>
                    <VisitFormOutline before={BEFORE} after={AFTER} />
                    <VisitFormDate />
                    <h2 id="host-due">Due and overdue</h2>
                    <VisitFormForms />
                    <LaterNextVisits />
                </>
            ),
        }
    )
    await loaded()
    await editable(FOLLOW_UP_FORM)
    await userEvent.click(
        page.getByRole('button', { name: 'Show next visits' })
    )
    await expect
        .poll(() =>
            StubObserver.made
                .at(-1)
                ?.targets.some(({ id }) => id === 'host-next')
        )
        .toBe(true)
    scrolledTo('Next visits')
    await expect
        .element(link('Next visits'))
        .toHaveAttribute('aria-current', 'location')
})

test('a removed form leaves the outline', async () => {
    await renderVisit({ events: {} }, { children: visit() })
    await loaded()
    await addForm(/^Child visit/)
    await addForm(/^Nutrition check/)
    await expect.element(link(NUTRITION_FORM)).toBeVisible()
    await userEvent.click(
        page.getByRole('button', { name: `Remove ${NUTRITION_FORM}` })
    )
    await expect.element(link(NUTRITION_FORM)).not.toBeInTheDocument()
    await expect.element(link(CHILD_FORM)).toBeVisible()
})

test('long names wrap', async () => {
    await page.viewport(360, 640)
    onTestFinished(() => page.viewport(1280, 720))
    await renderVisit(
        {},
        {
            addEventId: SCHEDULED,
            children: visit([
                {
                    id: 'due',
                    label: 'Pneumonoultramicroscopicsilicovolcanoconiosis screenings due and overdue at this clinic',
                    targetId: 'host-due',
                    badge: '12',
                },
            ]),
        }
    )
    await loaded()
    await editable(FOLLOW_UP_FORM)
    await expect.element(link('Measurements 1 left')).toBeVisible()
    const element = nav().element()
    expect(element.scrollWidth).toBeLessThanOrEqual(element.clientWidth)
    expect(element.clientWidth).toBeLessThanOrEqual(360)
    const root = document.documentElement
    expect(root.scrollWidth).toBeLessThanOrEqual(root.clientWidth)
})
