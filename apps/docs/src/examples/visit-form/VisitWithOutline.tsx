import { useId, useState } from 'react'
import { ValueInput } from '@/components/dhis2-value-input'
import { todayIso } from '@/components/dhis2-value-types'
import { generateUid } from '@/components/event-form'
import {
    useVisitFormContribution,
    useVisitFormEnrollments,
    useVisitFormEvents,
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

const RMNCH = 'WSGAb5XwJ3Y'
const ANC_VISIT = 'edqlbukwRfQ'

const NextVisit = () => {
    const { settings, orgUnitId, record } = useVisitFormVisit()
    const enrollments = useVisitFormEnrollments()
    const events = useVisitFormEvents()
    const enrollment = enrollments.get(RMNCH)
    const open = events
        .get(RMNCH)
        ?.find(({ programStageId }) => programStageId === ANC_VISIT)
    const [made] = useState(generateUid)
    const inputId = useId()
    const [date, setDate] = useState<string | null>(null)
    const [invalid, setInvalid] = useState(false)
    const [savedDate, setSavedDate] = useState<string | null>(null)
    const [errors, setErrors] = useState<string[]>([])
    useVisitFormContribution('next-visit', {
        dirty: invalid || date !== savedDate,
        collect: () => {
            if (invalid) {
                return {
                    ok: false,
                    focus: () => document.getElementById(inputId)?.focus(),
                }
            }
            return date === null || enrollment === undefined
                ? { ok: true }
                : {
                      ok: true,
                      events: [
                          {
                              event: open?.eventId ?? made,
                              program: RMNCH,
                              programStage: ANC_VISIT,
                              enrollment: enrollment.enrollmentId,
                              trackedEntity: record.trackedEntity,
                              orgUnit: orgUnitId,
                              status: 'SCHEDULE',
                              scheduledAt: date,
                              dataValues: [],
                          },
                      ],
                  }
        },
        placeReport: (report) =>
            setErrors(
                report.validationReport.errorReports.map(
                    ({ message }) => message
                )
            ),
        markSaved: () => {
            setSavedDate(date)
            setErrors([])
        },
    })
    return (
        <section aria-labelledby="next-heading" className="flex flex-col gap-2">
            <h2 id="next-heading" className="m-0 text-lg font-semibold">
                Next visits
            </h2>
            {enrollment === undefined ? (
                <p className="m-0 text-sm">
                    She is not in antenatal care. Add a form of it to book her
                    next visit.
                </p>
            ) : (
                <ValueInput
                    id={inputId}
                    field={{ valueType: 'DATE' }}
                    settings={settings}
                    label="Next antenatal care visit"
                    value={date}
                    onChange={(value, problem) => {
                        setInvalid(problem !== undefined)
                        if (problem === undefined) {
                            setDate(value)
                        }
                    }}
                    messages={errors.map((text) => ({ tone: 'error', text }))}
                />
            )}
        </section>
    )
}

const Page = () => {
    return (
        <div className="grid gap-6 md:grid-cols-[14rem_minmax(0,1fr)] print:block">
            <div className="flex flex-col gap-2 md:sticky md:top-4 md:self-start">
                <VisitFormOutline
                    after={[
                        {
                            id: 'next',
                            label: 'Next visits',
                            targetId: 'next-heading',
                        },
                    ]}
                />
                <VisitFormAdd look="row" />
            </div>
            <div className="flex min-w-0 flex-col gap-6">
                <VisitFormDate />
                <VisitFormForms />
                <NextVisit />
                <VisitFormFeedback />
                <VisitFormActions>
                    <VisitFormStatus />
                    <VisitFormNext />
                </VisitFormActions>
            </div>
        </div>
    )
}

const VisitWithOutline = () => {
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

export default VisitWithOutline
