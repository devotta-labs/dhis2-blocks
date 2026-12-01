import { useState } from 'react'
import { todayIso } from '@/components/dhis2-value-types'
import {
    NextVisits,
    NextVisitsHeading,
    NextVisitsList,
} from '@/components/next-visits'
import {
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

const Page = () => (
    <div className="grid gap-6 md:grid-cols-[14rem_minmax(0,1fr)] print:block">
        <div className="flex flex-col gap-2 md:sticky md:top-4 md:self-start">
            <VisitFormOutline
                after={[{ id: 'next', label: 'Next visits', targetId: 'next' }]}
            />
            <VisitFormAdd look="row" />
        </div>
        <div className="flex min-w-0 flex-col gap-6">
            <VisitFormDate />
            <VisitFormForms />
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
