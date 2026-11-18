import { page, userEvent } from 'vitest/browser'
import type { VisitSchedule } from '@/components/visit-schedule'
import { CHILD_FORM, parts, weigh } from '../../visit-form/__tests__/parts'
import {
    addForm,
    type bodyOf,
    CHILD,
    CLINIC,
    NUTRITION,
    NUTRITION_CHECK,
    PERSON_RECORD,
    renderVisit,
    scheduledFollowUp,
} from '../../visit-form/__tests__/serve'
import { NextVisits } from '../ui/NextVisits'
import { SCHEDULE } from './schedule'

/** Her child health enrolment, at this clinic and with its incident date, as DHIS2 holds it: closing sends it again. */
export const CHILD_HERE = {
    ...PERSON_RECORD.enrollments[0],
    orgUnit: CLINIC,
    occurredAt: '2026-01-10T00:00:00.000',
}

/** A visit with Next visits among its parts. */
export const visit = (
    schedule: VisitSchedule = SCHEDULE,
    served: Parameters<typeof renderVisit>[0] = {},
    props: Parameters<typeof renderVisit>[1] = {}
) =>
    renderVisit(
        { enrollments: [CHILD_HERE], ...served },
        { children: parts(<NextVisits schedule={schedule} />), ...props }
    )

export const nextVisits = () =>
    page.getByRole('region', { name: 'Next visits' })
/** The row of a programme, by its name. */
export const row = (program: string) =>
    nextVisits().getByRole('group', { name: new RegExp(`^${program} `) })
export const dateOf = (program: string) =>
    row(program).getByRole('textbox', { name: 'Date', exact: true })

export const pick = async (program: string, date: string) => {
    await userEvent.fill(dateOf(program), date)
    await userEvent.keyboard('{Tab}')
}

/** A Child visit weighed, so the visit has a form to save. */
export const recordChildVisit = async () => {
    await addForm(/^Child visit/)
    await weigh(CHILD_FORM, '15')
}

const NUTRITION_ENROLMENT = 'enrolNutri1'

/** Her Nutrition check a month and a half ago. */
export const oldCheck = {
    event: 'evNutOld001',
    status: 'COMPLETED',
    program: NUTRITION,
    programStage: NUTRITION_CHECK,
    enrollment: NUTRITION_ENROLMENT,
    orgUnit: CLINIC,
    occurredAt: '2026-10-01T00:00:00.000',
    dataValues: [],
}

/** She is in Nutrition here too, and two weeks from her last check is past: its repeat falls before the visit. */
export const NUTRITION_HERE = {
    enrollments: [
        CHILD_HERE,
        {
            enrollment: NUTRITION_ENROLMENT,
            program: NUTRITION,
            status: 'ACTIVE',
            orgUnit: CLINIC,
            enrolledAt: '2026-01-10T00:00:00.000',
        },
    ],
    events: { [CHILD]: [scheduledFollowUp], [NUTRITION]: [oldCheck] },
}

/** An import's events in a stage. */
export const inStage = (
    body: ReturnType<typeof bodyOf> | undefined,
    stage: string
) => body?.events.filter(({ programStage }) => programStage === stage) ?? []
