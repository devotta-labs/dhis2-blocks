import { useState } from 'react'
import { todayIso } from '@/components/dhis2-value-types'
import { VisitForm } from '@/components/visit-form'

/**
 * Records today's visit of a woman in the WHO RMNCH Tracker of the DHIS2 Sierra Leone demo database, at her clinic.
 * Add forms from any programme the clinic runs: one she is not in starts her care with the same Save. Replace the ids
 * with ones from your own instance.
 */
const RecordVisit = () => {
    const [date, setDate] = useState(todayIso)
    const [said, setSaid] = useState<string>()
    return (
        <div className="flex flex-col gap-4">
            <VisitForm
                trackedEntityId="Y8aEiTpHSSQ"
                orgUnitId="m7fBMpmVpSM"
                date={date}
                onDateChange={setDate}
                onSaved={({ eventIds, enrollmentIds }) =>
                    setSaid(
                        `Saved ${eventIds.length} forms and ${enrollmentIds.length} new enrolments`
                    )
                }
            />
            {said === undefined ? null : <p role="status">{said}</p>}
        </div>
    )
}

export default RecordVisit
