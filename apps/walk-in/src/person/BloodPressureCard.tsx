import {
    ObservationCard,
    ObservationLabel,
    ObservationLegend,
    ObservationRecorded,
    ObservationSparkline,
    useObservation,
} from '@/components/observation-cards'
import i18n from '@dhis2/d2-i18n'

function BloodPressureValue({
    systolic,
    diastolic,
}: {
    systolic: string
    diastolic: string
}) {
    const sys = useObservation(systolic)
    const dia = useObservation(diastolic)
    if (sys.status !== 'ready' || sys.series.latest === undefined) return null
    const latest = sys.series.latest
    const pair =
        dia.status === 'ready' &&
        dia.series.latest?.source.eventId === latest.source.eventId
            ? dia.series.latest
            : undefined
    const text =
        pair === undefined ? latest.value : `${latest.value}/${pair.value}`
    return (
        <p className="m-0 flex min-w-0 flex-wrap items-baseline gap-x-1 gap-y-1">
            <span className="min-w-0 text-3xl leading-none font-semibold tabular-nums">
                {text}
            </span>
            <span className="text-sm text-dhis2-muted-foreground">mmHg</span>
        </p>
    )
}

/** Blood pressure as a clinician reads it, 149/99, from one form: the card takes one data element, so the value part pairs the two. The legend and the trend line are the systolic's. */
export function BloodPressureCard({
    systolic,
    diastolic,
}: {
    systolic: string
    diastolic: string
}) {
    return (
        <ObservationCard
            dataElement={systolic}
            label={i18n.t('Blood pressure')}
        >
            <ObservationLabel />
            <BloodPressureValue systolic={systolic} diastolic={diastolic} />
            <ObservationLegend />
            <ObservationSparkline />
            <ObservationRecorded />
        </ObservationCard>
    )
}
