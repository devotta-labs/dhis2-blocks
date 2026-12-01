import i18n from '@dhis2/d2-i18n'
import { useId, useState } from 'react'
import { ValueInput } from '@/components/dhis2-value-input'
import { todayIso } from '@/components/dhis2-value-types'
import { Button } from '@/components/dhis2/ui/button'
import { generateUid } from '@/components/event-form'
import {
    useVisitFormActions,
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

/**
 * Today's visit of a woman in the WHO RMNCH Tracker of the DHIS2 Sierra Leone demo database, laid out in two columns:
 * the outline of the visit beside it, her due visits above the forms and her next antenatal care visit below them,
 * booked in the same Save. Replace the ids with ones from your own instance.
 */

const RMNCH = 'WSGAb5XwJ3Y'
const ANC_VISIT = 'edqlbukwRfQ'

/** Her scheduled events no form on the page fills yet, in every programme, that Add can add here. */
const useDue = () => {
    const events = useVisitFormEvents()
    return [...events.values()]
        .flat()
        .filter(({ addable }) => addable)
        .sort((a, b) => a.scheduledAt.localeCompare(b.scheduledAt))
}

const DueList = () => {
    const due = useDue()
    const { addScheduled } = useVisitFormActions()
    return (
        <section aria-labelledby="due-heading" className="flex flex-col gap-2">
            <h2 id="due-heading" className="m-0 text-lg font-semibold">
                Due and overdue
            </h2>
            {due.length === 0 ? (
                <p className="m-0 text-sm">Nothing is due.</p>
            ) : (
                <ul className="m-0 flex list-none flex-col gap-1 p-0">
                    {due.map(({ eventId, scheduledAt }) => (
                        <li key={eventId} className="flex items-center gap-3">
                            <span>Visit due {scheduledAt}</span>
                            <Button
                                type="button"
                                size="sm"
                                variant="outline"
                                aria-label={i18n.t(
                                    'Add the visit due {{date}}',
                                    {
                                        date: scheduledAt,
                                    }
                                )}
                                onClick={() => addScheduled(eventId)}
                            >
                                Add
                            </Button>
                        </li>
                    ))}
                </ul>
            )}
        </section>
    )
}

/** Books her next antenatal care visit in the visit's own import: it moves the one already open, else adds one. */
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
    // What is typed is not a date: Save is held back rather than booking the last good one.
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
    const due = useDue()
    return (
        // The page lays the columns out: here the outline stays in view beside the visit.
        <div className="grid gap-6 md:grid-cols-[14rem_minmax(0,1fr)]">
            <VisitFormOutline
                before={[
                    {
                        id: 'due',
                        label: 'Due and overdue',
                        targetId: 'due-heading',
                        badge:
                            due.length === 0 ? undefined : String(due.length),
                    },
                ]}
                after={[
                    {
                        id: 'next',
                        label: 'Next visits',
                        targetId: 'next-heading',
                    },
                ]}
                className="md:sticky md:top-4 md:self-start"
            />
            <div className="flex min-w-0 flex-col gap-6">
                <VisitFormDate />
                <DueList />
                <VisitFormForms />
                <VisitFormAdd />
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
