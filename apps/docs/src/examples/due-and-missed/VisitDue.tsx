import { useState } from 'react'
import {
    DueAndMissed,
    DueAndMissedAction,
    DueAndMissedHeading,
    DueAndMissedList,
    useDueItem,
} from '@/components/due-and-missed'
import { todayIso } from '@/components/dhis2-value-types'
import {
    useVisitFormActions,
    useVisitFormVisit,
    VisitForm,
    VisitFormActions,
    VisitFormAdd,
    VisitFormDate,
    VisitFormFeedback,
    VisitFormForms,
    VisitFormNext,
    VisitFormStatus,
} from '@/components/visit-form'
import type { VisitSchedule } from '@/components/visit-schedule'

/**
 * Today's visit of a woman in the WHO RMNCH Tracker of the DHIS2 Sierra Leone demo database, with what is due at the
 * clinic listed among its forms. Add puts the booking's form on the page, and a booking a form fills leaves the list.
 * Replace the ids with ones from your own instance.
 */
const RMNCH = 'WSGAb5XwJ3Y'

const schedule: VisitSchedule = {
    programs: [
        {
            kind: 'onRequest',
            programId: RMNCH,
            step: {
                programStageId: 'WZbXY0S00lP',
                label: 'First antenatal care visit',
                reason: '',
                lateAfterDays: 14,
            },
        },
        {
            kind: 'onRequest',
            programId: RMNCH,
            step: {
                programStageId: 'edqlbukwRfQ',
                label: 'Second antenatal care visit',
                reason: '',
                lateAfterDays: 14,
            },
        },
    ],
}

const AddAction = () => {
    const { eventId } = useDueItem()
    const { addScheduled } = useVisitFormActions()
    return (
        <DueAndMissedAction onClick={() => addScheduled(eventId)}>
            Add
        </DueAndMissedAction>
    )
}

const Due = () => {
    const visit = useVisitFormVisit()
    return (
        <DueAndMissed
            record={visit.record}
            schedule={schedule}
            orgUnitId={visit.orgUnitId}
            calendar={visit.settings.calendar}
            today={visit.date}
            dueBy={visit.date}
            exclude={visit.forms.map(({ eventId }) => eventId)}
        >
            <DueAndMissedHeading id="due">Due and overdue</DueAndMissedHeading>
            <DueAndMissedList action={<AddAction />} />
        </DueAndMissed>
    )
}

const VisitDue = () => {
    const [date, setDate] = useState(todayIso)
    return (
        <VisitForm
            trackedEntityId="Y8aEiTpHSSQ"
            orgUnitId="m7fBMpmVpSM"
            date={date}
            onDateChange={setDate}
            className="max-w-3xl"
        >
            <VisitFormDate />
            <Due />
            <VisitFormForms />
            <VisitFormAdd />
            <VisitFormFeedback />
            <VisitFormActions>
                <VisitFormStatus />
                <VisitFormNext />
            </VisitFormActions>
        </VisitForm>
    )
}

export default VisitDue
