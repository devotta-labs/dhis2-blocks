import { useState } from 'react'
import type { ReactNode } from 'react'
import { page, userEvent } from 'vitest/browser'
import { VisitFormActions } from '../ui/VisitFormActions'
import { VisitFormNext } from '../ui/VisitFormNext'
import { VisitFormStatus } from '../ui/VisitFormStatus'
import { VisitFormAdd } from '../ui/VisitFormAdd'
import { VisitFormDate } from '../ui/VisitFormDate'
import { VisitFormForms } from '../ui/VisitFormForms'
import { useVisitFormPlaces, VisitFormOutline } from '../ui/VisitFormOutline'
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

afterEach(() => {
    vi.restoreAllMocks()
})

const scrolling = (children: ReactNode) => (
    <div data-testid="scroller" style={{ height: 90, overflowY: 'auto' }}>
        <header style={{ height: 90 }} />
        {children}
        <div style={{ height: 2000 }} />
    </div>
)

const scrolledToTop = () => {
    page.getByTestId('scroller').element().scrollTop = 0
}

const scrolledTo = (name: string) => {
    const box = page.getByTestId('scroller').element()
    const id = link(name).element().getAttribute('href')?.slice(1) ?? ''
    const target = document.getElementById(id)
    if (target === null) {
        throw new Error(`No heading for ${name}`)
    }
    box.scrollTop +=
        target.getBoundingClientRect().top - box.getBoundingClientRect().top
}

const NUTRITION_FORM = 'Nutrition check · Nutrition'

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

const visit = (before = BEFORE) => (
    <>
        <VisitFormOutline before={before} after={AFTER} />
        <VisitFormDate />
        <h2 id="host-due">Due and overdue</h2>
        <VisitFormForms />
        <VisitFormAdd />
        <h2 id="host-next">Next visits</h2>
        <VisitFormActions>
            <VisitFormStatus />
            <VisitFormNext />
        </VisitFormActions>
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
    await expect.element(link('Measurements')).toBeVisible()
    const links = nav().getByRole('link').elements()
    expect(links.map((each) => each.firstChild?.textContent)).toEqual([
        'Due and overdue',
        FOLLOW_UP_FORM,
        'Measurements',
        'Remarks',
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
    await expect.element(link('Due and overdue 1')).toBeVisible()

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
    await expect.element(link(FOLLOW_UP_FORM)).toBeVisible()
    expect(link('Measurements').query()).toBeNull()

    await userEvent.click(toggle(FOLLOW_UP_FORM))
    await editable(FOLLOW_UP_FORM)
    await expect.element(link('Measurements')).toBeVisible()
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

    await userEvent.click(toggle(FOLLOW_UP_FORM))
    await expect.element(link('Measurements')).not.toBeInTheDocument()
    await userEvent.click(link(FOLLOW_UP_FORM))
    await expect.element(toggle(FOLLOW_UP_FORM)).toHaveFocus()
    await expect
        .element(toggle(FOLLOW_UP_FORM))
        .toHaveAttribute('aria-expanded', 'true')
    await expect.element(link('Measurements')).toBeVisible()
})

test('badges for rule flags and To fix, none for required fields left, and hidden-section lines', async () => {
    await renderVisit(
        { sectionRules: true },
        { addEventId: SCHEDULED, children: visit() }
    )
    await loaded()
    await editable(FOLLOW_UP_FORM)
    const line = nav().getByText('Remarks hidden by rules', { exact: true })
    await expect.element(link('Measurements')).toBeVisible()
    expect(nav().getByText(/left/).query()).toBeNull()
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
    await renderVisit(
        {},
        { addEventId: SCHEDULED, children: scrolling(visit()) }
    )
    await loaded()
    await editable(FOLLOW_UP_FORM)
    await addForm(/^Child visit/)
    await expect.element(link(CHILD_FORM)).toBeVisible()
    await expect.element(link('Measurements')).toBeVisible()
    scrolledToTop()
    await expect
        .element(link('Due and overdue 1'))
        .toHaveAttribute('aria-current', 'location')
    for (const name of [
        FOLLOW_UP_FORM,
        'Measurements',
        CHILD_FORM,
        'Next visits',
    ]) {
        scrolledTo(name)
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

const marked = () =>
    nav().element().querySelector('[data-current] a')?.getAttribute('href') ??
    undefined

test('the form holding the entry in view is marked, and no form is while a host entry is in view', async () => {
    await renderVisit(
        {},
        { addEventId: SCHEDULED, children: scrolling(visit()) }
    )
    await loaded()
    await editable(FOLLOW_UP_FORM)
    await addForm(/^Child visit/)
    await expect.element(link('Measurements')).toBeVisible()
    scrolledToTop()
    await expect.poll(marked).toBeUndefined()

    const followUp = link(FOLLOW_UP_FORM).element().getAttribute('href')
    scrolledTo('Measurements')
    await expect.poll(marked).toBe(followUp)
    expect(link(FOLLOW_UP_FORM).element().hasAttribute('aria-current')).toBe(
        false
    )

    scrolledTo(CHILD_FORM)
    await expect
        .poll(marked)
        .toBe(link(CHILD_FORM).element().getAttribute('href'))
    scrolledTo('Next visits')
    await expect.poll(marked).toBeUndefined()
})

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
    await renderVisit(
        {},
        {
            addEventId: SCHEDULED,
            children: scrolling(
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
        .element(page.getByRole('heading', { name: 'Next visits' }))
        .toBeVisible()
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
    await expect.element(link('Measurements')).toBeVisible()
    const element = nav().element()
    expect(element.scrollWidth).toBeLessThanOrEqual(element.clientWidth)
    expect(element.clientWidth).toBeLessThanOrEqual(360)
    const root = document.documentElement
    expect(root.scrollWidth).toBeLessThanOrEqual(root.clientWidth)
})

test('there is no outline with no form, and one from the first form on', async () => {
    await renderVisit(
        { events: {} },
        {
            children: (
                <>
                    <VisitFormOutline />
                    <VisitFormDate />
                    <VisitFormForms />
                    <VisitFormAdd />
                </>
            ),
        }
    )
    await loaded()
    expect(nav().query()).toBeNull()
    await addForm(/^Child visit/)
    await editable(CHILD_FORM)
    await expect.element(link(CHILD_FORM)).toBeVisible()
})

const Places = () => {
    const places = useVisitFormPlaces()
    return <p data-testid="places">{places}</p>
}

test('useVisitFormPlaces counts one for a short form and more for a sectioned one', async () => {
    await renderVisit(
        { events: {} },
        {
            children: (
                <>
                    <Places />
                    <VisitFormDate />
                    <VisitFormForms />
                    <VisitFormAdd />
                </>
            ),
        }
    )
    await loaded()
    await addForm(/^Child visit/)
    await editable(CHILD_FORM)
    await expect.element(page.getByTestId('places')).toHaveTextContent('1')
    await addForm(/^Follow-up/)
    await editable(FOLLOW_UP_FORM)
    await expect.element(page.getByTestId('places')).toHaveTextContent('4')
})

test('a host can find the outline by its slot', async () => {
    await renderVisit(
        {},
        {
            addEventId: SCHEDULED,
            children: (
                <>
                    <VisitFormOutline />
                    <VisitFormForms />
                </>
            ),
        }
    )
    await editable(FOLLOW_UP_FORM)
    await expect.element(link('Remarks')).toBeVisible()
    expect(nav().element().getAttribute('data-slot')).toBe('visit-form-outline')
})

test("a folded form's link carries its sections' counts, and loses them unfolded", async () => {
    await renderVisit(
        { sectionRules: true },
        { addEventId: SCHEDULED, children: visit() }
    )
    await loaded()
    await weigh(FOLLOW_UP_FORM, '120')
    await expect.element(link('Measurements 1 flag')).toBeVisible()
    await expect.element(link(FOLLOW_UP_FORM)).toBeVisible()

    await userEvent.click(toggle(FOLLOW_UP_FORM))
    await expect.element(link(`${FOLLOW_UP_FORM} 1 flag`)).toBeVisible()
    expect(link('Measurements 1 flag').query()).toBeNull()

    await userEvent.click(toggle(FOLLOW_UP_FORM))
    await expect.element(link('Measurements 1 flag')).toBeVisible()
    await expect.element(link(FOLLOW_UP_FORM)).toBeVisible()
})

test('onJump is called after each jump, from a host entry, a form and a section', async () => {
    const landed: (string | undefined)[] = []
    const onJump = () => {
        landed.push(document.activeElement?.id)
    }
    await renderVisit(
        {},
        {
            addEventId: SCHEDULED,
            children: (
                <>
                    <VisitFormOutline
                        before={BEFORE}
                        after={AFTER}
                        onJump={onJump}
                    />
                    <h2 id="host-due">Due and overdue</h2>
                    <VisitFormForms />
                    <h2 id="host-next">Next visits</h2>
                </>
            ),
        }
    )
    await editable(FOLLOW_UP_FORM)
    await userEvent.click(link('Due and overdue 1'))
    await userEvent.click(link(FOLLOW_UP_FORM))
    await userEvent.click(link('Measurements'))
    expect(landed).toEqual([
        'host-due',
        toggle(FOLLOW_UP_FORM).element().id,
        heading3('Measurements').element().id,
    ])
})

const currentOnly = async (kg?: string) => {
    await renderVisit(
        { events: {}, sectionRules: true },
        {
            children: (
                <>
                    <VisitFormOutline
                        before={BEFORE}
                        after={AFTER}
                        sections="current"
                    />
                    <VisitFormDate />
                    <h2 id="host-due">Due and overdue</h2>
                    <VisitFormForms />
                    <VisitFormAdd />
                    <h2 id="host-next">Next visits</h2>
                    <VisitFormActions>
                        <VisitFormStatus />
                        <VisitFormNext />
                    </VisitFormActions>
                    <div className="h-[200vh]" />
                </>
            ),
        }
    )
    await loaded()
    await addForm(/^Child visit/)
    await editable(CHILD_FORM)
    await addForm(/^Follow-up/)
    await editable(FOLLOW_UP_FORM)
    if (kg !== undefined) {
        await weigh(CHILD_FORM, kg)
        await weigh(FOLLOW_UP_FORM, kg)
    }
    scrollTo(0, 0)
}

test('with sections="current", only the form in view lists its sections, the others their counts summed', async () => {
    await currentOnly('150')
    await expect.element(link(`${FOLLOW_UP_FORM} 1 flag`)).toBeVisible()
    expect(link('Measurements 1 flag').query()).toBeNull()
    expect(link('Remarks').query()).toBeNull()
    await expect.element(link(CHILD_FORM)).toBeVisible()

    await userEvent.click(link(`${FOLLOW_UP_FORM} 1 flag`))
    await expect.element(link('Measurements 1 flag')).toBeVisible()
    await expect.element(link('Remarks')).toBeVisible()
    await expect.element(link(FOLLOW_UP_FORM)).toBeVisible()
    await expect.element(link(`${CHILD_FORM} 1 flag`)).toBeVisible()
})

test('with sections="current", a form with something to fix keeps its sections listed', async () => {
    await currentOnly()
    await expect.element(link(FOLLOW_UP_FORM)).toBeVisible()
    await userEvent.click(page.getByRole('button', { name: 'Save' }))
    await expect.element(link('Measurements To fix')).toBeVisible()
    await expect.element(link(FOLLOW_UP_FORM)).toBeVisible()
    const current = nav()
        .getByRole('link')
        .elements()
        .find((each) => each.hasAttribute('aria-current'))
    expect(current?.firstChild?.textContent).not.toBe(FOLLOW_UP_FORM)
    expect(current?.firstChild?.textContent).not.toBe('Measurements')
})
