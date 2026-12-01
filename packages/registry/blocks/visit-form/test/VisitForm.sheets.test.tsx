import { page, userEvent } from 'vitest/browser'
import { VisitFormActions } from '../ui/VisitFormActions'
import { VisitFormNext } from '../ui/VisitFormNext'
import { VisitFormStatus } from '../ui/VisitFormStatus'
import { VisitFormAdd } from '../ui/VisitFormAdd'
import { VisitFormDate } from '../ui/VisitFormDate'
import { VisitFormForms } from '../ui/VisitFormForms'
import { CHILD_FORM, FOLLOW_UP_FORM, save } from './parts'
import {
    CHILD,
    editable,
    formOf,
    loaded,
    renderVisit,
    SCHEDULED,
    savedChildVisit,
    scheduledFollowUp,
} from './serve'

const twoForms = async (look?: 'rules' | 'sheets') => {
    await renderVisit(
        { events: { [CHILD]: [savedChildVisit, scheduledFollowUp] } },
        {
            addEventId: SCHEDULED,
            printHeader: 'Amina Diallo · Kaliyo Health Centre',
            children: (
                <>
                    <VisitFormDate />
                    <VisitFormForms look={look} />
                    <VisitFormAdd />
                    <VisitFormActions>
                        <VisitFormStatus />
                        <VisitFormNext />
                    </VisitFormActions>
                </>
            ),
        }
    )
    await loaded()
    await editable(FOLLOW_UP_FORM)
    await expect
        .element(
            page.getByText('2 forms · no flags · 1 required left', {
                exact: true,
            })
        )
        .toBeVisible()
}

const heading = (form: string) =>
    page.getByRole('heading', { level: 2, name: form, exact: true })

const row = (form: string) =>
    heading(form).element().parentElement?.textContent ?? ''

test('each sheet keeps its heading and region named "<stage> · <programme>"', async () => {
    await twoForms('sheets')
    for (const form of [CHILD_FORM, FOLLOW_UP_FORM]) {
        await expect.element(heading(form)).toBeVisible()
        expect(formOf(form).element().tagName).toBe('SECTION')
    }
    const style = getComputedStyle(formOf(FOLLOW_UP_FORM).element())
    expect(style.borderBottomWidth).not.toBe('0px')
    expect(style.borderLeftWidth).not.toBe('0px')
})

test('a stored form not opened says Saved beside its heading, until opened', async () => {
    await twoForms('sheets')
    expect(row(CHILD_FORM)).toContain('Saved')
    await userEvent.click(
        page.getByRole('button', { name: `Edit ${CHILD_FORM}` })
    )
    await editable(CHILD_FORM)
    await expect.poll(() => row(CHILD_FORM)).not.toContain('Saved')
})

test('an open sheet shows To fix beside its heading after a held-back Save, and never its required fields left', async () => {
    await twoForms('sheets')
    expect(row(FOLLOW_UP_FORM)).not.toContain('left')
    await userEvent.click(save())
    await expect.poll(() => row(FOLLOW_UP_FORM)).toContain('To fix')
    expect(row(FOLLOW_UP_FORM)).not.toContain('left')
    expect(row(FOLLOW_UP_FORM)).not.toContain('Saved')
})

test('with rules, neither Saved nor the counts are beside a heading', async () => {
    await twoForms()
    expect(row(CHILD_FORM)).not.toContain('Saved')
    await userEvent.click(save())
    await expect
        .element(
            page.getByText('2 forms · no flags · 1 to fix', { exact: true })
        )
        .toBeVisible()
    expect(row(FOLLOW_UP_FORM)).not.toContain('To fix')
})

test("each sheet carries the visit's printHeader, for its printed page", async () => {
    await twoForms('sheets')
    for (const form of [CHILD_FORM, FOLLOW_UP_FORM]) {
        expect(formOf(form).element().firstElementChild?.textContent).toBe(
            'Amina Diallo · Kaliyo Health Centre'
        )
    }
})

test('with rules no form carries the printHeader', async () => {
    await twoForms('rules')
    expect(
        page.getByText('Amina Diallo · Kaliyo Health Centre').elements()
    ).toEqual([])
})
