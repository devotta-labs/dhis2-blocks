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

/** Her Child visit saved today, not opened, and the Follow-up scheduled for her, opened with its weight left. */
const twoForms = async (look?: 'rules' | 'sheets') => {
    await renderVisit(
        { events: { [CHILD]: [savedChildVisit, scheduledFollowUp] } },
        {
            addEventId: SCHEDULED,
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
    // Each form's counts are in once the line beside the actions counts them.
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

/** What a form's heading row says, its heading and what is beside it. */
const row = (form: string) =>
    heading(form).element().parentElement?.textContent ?? ''

test('each sheet keeps its heading and region named "<stage> · <programme>"', async () => {
    await twoForms('sheets')
    for (const form of [CHILD_FORM, FOLLOW_UP_FORM]) {
        await expect.element(heading(form)).toBeVisible()
        expect(formOf(form).element().tagName).toBe('SECTION')
    }
    // A box all round, where rules draw only a line above.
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
