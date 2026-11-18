import {
    EventForm,
    EventFormActions,
    EventFormFields,
    EventFormOutline,
} from '@/components/event-form'

/**
 * The first antenatal care visit (`Evahwp3zrQ4`) in the WHO RMNCH Tracker of the DHIS2 Sierra Leone demo database,
 * with its sections listed beside the fields. Replace the ids with ones from your own instance.
 */
const LongFormOutline = () => (
    <EventForm
        programId="WSGAb5XwJ3Y"
        programStageId="WZbXY0S00lP"
        orgUnitId="m7fBMpmVpSM"
        eventId="Evahwp3zrQ4"
        enrollmentId="PE6abx7Zhn0"
        trackedEntityId="Y8aEiTpHSSQ"
        className="max-w-4xl"
    >
        <div className="grid gap-6 md:grid-cols-[12rem_minmax(0,1fr)]">
            {/* The page lays the outline out: here it stays in view beside the fields. */}
            <EventFormOutline className="md:sticky md:top-4 md:self-start" />
            <div className="flex min-w-0 flex-col gap-6">
                <EventFormFields />
                <EventFormActions />
            </div>
        </div>
    </EventForm>
)

export default LongFormOutline
