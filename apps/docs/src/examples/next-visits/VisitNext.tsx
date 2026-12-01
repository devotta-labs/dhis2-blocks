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
    NextVisits,
    NextVisitsHeading,
    NextVisitsList,
} from '@/components/next-visits'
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
    VisitFormOutline,
    VisitFormStatus,
} from '@/components/visit-form'
import type { VisitSchedule } from '@/components/visit-schedule'

const TB_FOLLOW_UP_STAGE = 'TBFollowUp1'

const schedule: VisitSchedule = {
    programs: [
        {
            kind: 'sequence',
            programId: 'IpHINAT79UW',
            passed: 'skip',
            offerClose: true,
            steps: [
                {
                    programStageId: 'A03MvHHogjR',
                    label: 'Birth',
                    anchor: { from: 'enrollmentDate' },
                    after: { days: 0 },
                    reason: 'on enrolment',
                    lateAfterDays: 7,
                },
                {
                    programStageId: 'ZzYYXq4fJie',
                    label: 'Baby postnatal',
                    anchor: { from: 'enrollmentDate' },
                    after: { days: 42 },
                    reason: '6 weeks',
                    lateAfterDays: 7,
                },
            ],
        },
        {
            kind: 'repeat',
            programId: 'WSGAb5XwJ3Y',
            step: {
                programStageId: 'edqlbukwRfQ',
                label: 'Second antenatal care visit',
                timing: { after: { days: 28 }, reason: 'in 4 weeks' },
                lateAfterDays: 14,
            },
        },
        {
            kind: 'onRequest',
            programId: 'ur1Edk5Oe2n',
            step: {
                programStageId: TB_FOLLOW_UP_STAGE,
                label: 'TB follow-up',
                reason: 'Asked for',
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

const Page = () => {
    const visit = useVisitFormVisit()
    return (
        <div className="grid gap-6 md:grid-cols-[14rem_minmax(0,1fr)]">
            <VisitFormOutline
                before={[
                    { id: 'due', label: 'Due and overdue', targetId: 'due' },
                ]}
                after={[{ id: 'next', label: 'Next visits', targetId: 'next' }]}
                className="md:sticky md:top-4 md:self-start"
            />
            <div className="flex min-w-0 flex-col gap-6">
                <VisitFormDate />
                <DueAndMissed
                    record={visit.record}
                    schedule={schedule}
                    orgUnitId={visit.orgUnitId}
                    calendar={visit.settings.calendar}
                    today={visit.date}
                    dueBy={visit.date}
                    exclude={visit.forms.map(({ eventId }) => eventId)}
                >
                    <DueAndMissedHeading id="due">
                        Due and overdue
                    </DueAndMissedHeading>
                    <DueAndMissedList action={<AddAction />} />
                </DueAndMissed>
                <VisitFormForms />
                <VisitFormAdd />
                <NextVisits schedule={schedule}>
                    <NextVisitsHeading id="next" />
                    <NextVisitsList />
                </NextVisits>
                <VisitFormFeedback />
                <VisitFormActions>
                    <VisitFormStatus />
                    <VisitFormNext />
                </VisitFormActions>
            </div>
        </div>
    )
}

const VisitNext = () => {
    const [date, setDate] = useState(todayIso)
    return (
        <VisitForm
            trackedEntityId="Y8aEiTpHSSQ"
            orgUnitId="m7fBMpmVpSM"
            date={date}
            onDateChange={setDate}
            className="max-w-5xl"
        >
            <Page />
        </VisitForm>
    )
}

export default VisitNext
