import { useRef, useState } from 'react'
import type { ReactNode } from 'react'
import { page, userEvent } from 'vitest/browser'
import type { ImportReport } from '@/components/event-form'
import type { VisitContributed } from '../lib/merge'
import {
    useVisitFormContribution,
    useVisitFormEnrollments,
    useVisitFormEvents,
    useVisitFormVisit,
} from '../ui/contributions'
import type { VisitFormEnrollments, VisitFormEvents } from '../ui/contributions'
import { useVisitFormActions } from '../ui/useVisitFormActions'
import { VisitFormActions } from '../ui/VisitFormActions'
import { VisitFormNext } from '../ui/VisitFormNext'
import { VisitFormStatus } from '../ui/VisitFormStatus'
import { VisitFormAdd } from '../ui/VisitFormAdd'
import { VisitFormDate } from '../ui/VisitFormDate'
import { VisitFormFeedback } from '../ui/VisitFormFeedback'
import { VisitFormForms } from '../ui/VisitFormForms'
import {
    addForm,
    CHILD,
    CHILD_ENROLMENT,
    CLINIC,
    editable,
    FOLLOW_UP,
    formOf,
    PERSON,
    SCHEDULED,
} from './serve'

export const CHILD_FORM = 'Child visit · Child health'
export const MALARIA_FORM = 'Malaria test · Malaria care'
export const FOLLOW_UP_FORM = 'Follow-up · Child health'
export const NEXT = 'evNext00001'

export const weight = (heading: string) =>
    formOf(heading).getByRole('textbox', { name: 'Weight (kg)' })

export const weigh = async (heading: string, kg: string) => {
    await editable(heading)
    await userEvent.click(weight(heading))
    await userEvent.keyboard(`${kg}{Tab}`)
}

export const save = () => page.getByRole('button', { name: 'Save' })

/** A Child health Follow-up booked for `scheduledAt`. */
export const booked = (scheduledAt: string, event = NEXT) => ({
    event,
    program: CHILD,
    programStage: FOLLOW_UP,
    enrollment: CHILD_ENROLMENT,
    trackedEntity: PERSON,
    orgUnit: CLINIC,
    status: 'SCHEDULE' as const,
    scheduledAt,
    dataValues: [],
})

export interface PartProps {
    /** What the part sends, from the visit's enrolments and open events and the date typed in it. */
    send?(read: {
        enrollments: VisitFormEnrollments
        events: VisitFormEvents
        typed: string
    }): VisitContributed
    /** Not ok while nothing is typed. */
    required?: boolean
    reports?: ImportReport[]
}

/** A next visit date: dirty while what is typed is not what was saved. */
export const Part = ({
    send = ({ typed }) => ({ events: [booked(typed)] }),
    required = false,
    reports = [],
}: PartProps) => {
    const enrollments = useVisitFormEnrollments()
    const events = useVisitFormEvents()
    const [typed, setTyped] = useState('')
    const [held, setHeld] = useState('')
    const collected = useRef('')
    const input = useRef<HTMLInputElement>(null)
    useVisitFormContribution('next', {
        dirty: typed !== held,
        collect: () => {
            if (required && typed === '') {
                return { ok: false, focus: () => input.current?.focus() }
            }
            collected.current = typed
            return { ok: true, ...send({ enrollments, events, typed }) }
        },
        placeReport: (report) => reports.push(report),
        markSaved: () => setHeld(collected.current),
    })
    return (
        <label>
            Next visit
            <input
                ref={input}
                value={typed}
                onChange={(event) => setTyped(event.target.value)}
            />
        </label>
    )
}

/** What the read hooks give, as JSON. */
export const Read = () => {
    const { date, orgUnitId, forms } = useVisitFormVisit()
    const enrollments = useVisitFormEnrollments()
    const events = useVisitFormEvents()
    const { addScheduled } = useVisitFormActions()
    const [pressed, setPressed] = useState<boolean>()
    return (
        <>
            <button
                type="button"
                onClick={() => setPressed(addScheduled(SCHEDULED))}
            >
                Press scheduled
            </button>
            <pre data-testid="read">
                {JSON.stringify({
                    date,
                    orgUnitId,
                    forms,
                    enrollments: Object.fromEntries(enrollments),
                    events: Object.fromEntries(events),
                    pressed,
                })}
            </pre>
        </>
    )
}
export const read = () =>
    JSON.parse(page.getByTestId('read').element().textContent ?? '{}')

export const parts = (part: ReactNode = <Part />) => (
    <>
        <VisitFormDate />
        <VisitFormForms />
        <VisitFormAdd />
        {part}
        <Read />
        <VisitFormFeedback />
        <VisitFormActions>
            <VisitFormStatus />
            <VisitFormNext />
        </VisitFormActions>
    </>
)

export const typeNext = async (date: string) => {
    await userEvent.click(page.getByRole('textbox', { name: 'Next visit' }))
    await userEvent.keyboard(date)
}

export const enrolMalaria = async () => {
    await addForm(/^Malaria test/)
    const malaria = formOf(MALARIA_FORM)
    await weigh(MALARIA_FORM, '50')
    await userEvent.fill(
        malaria.getByRole('textbox', { name: 'Incident date' }),
        '2026-11-10'
    )
    await userEvent.fill(malaria.getByRole('textbox', { name: 'Phone' }), '555')
    await userEvent.keyboard('{Tab}')
    await userEvent.click(malaria.getByRole('radio', { name: 'Female' }))
}
