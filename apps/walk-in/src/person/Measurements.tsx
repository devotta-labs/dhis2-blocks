import { dataElementId, programId } from '@/clinic/catalogue'
import {
    ObservationCard,
    ObservationsProvider,
} from '@/components/observation-cards'
import type { PersonEvent } from '@/components/visit-form'
import i18n from '@dhis2/d2-i18n'
import { useId } from 'react'
import { BloodPressureCard } from './BloodPressureCard'

const D = {
    weight: dataElementId('WLK_WEIGHT'),
    systolic: dataElementId('WLK_BP_SYS'),
    diastolic: dataElementId('WLK_BP_DIA'),
    temperature: dataElementId('WLK_TEMP'),
    oxygen: dataElementId('WLK_SPO2'),
    glucose: dataElementId('WLK_GLUCOSE'),
    haemoglobin: dataElementId('WLK_HB'),
}

/** Her latest readings, each coloured by its legend; one never recorded is left out, and with none the section is. */
export function Measurements({
    person,
    events,
}: {
    person: string
    events: readonly PersonEvent[]
}) {
    const headingId = useId()
    const recorded = new Set(
        events.flatMap(({ dataValues }) =>
            dataValues
                .filter(({ value }) => value !== '')
                .map(({ dataElement }) => dataElement)
        )
    )
    const cards = [
        {
            key: 'weight',
            show: recorded.has(D.weight),
            card: (
                <ObservationCard
                    dataElement={D.weight}
                    label={i18n.t('Weight')}
                    unit="kg"
                />
            ),
        },
        {
            key: 'blood-pressure',
            show: recorded.has(D.systolic),
            card: (
                <BloodPressureCard
                    systolic={D.systolic}
                    diastolic={D.diastolic}
                />
            ),
        },
        {
            key: 'temperature',
            show: recorded.has(D.temperature),
            card: (
                <ObservationCard
                    dataElement={D.temperature}
                    label={i18n.t('Temperature')}
                    unit="°C"
                />
            ),
        },
        {
            key: 'oxygen',
            show: recorded.has(D.oxygen),
            card: (
                <ObservationCard
                    dataElement={D.oxygen}
                    label={i18n.t('Oxygen saturation')}
                    unit="%"
                />
            ),
        },
        {
            key: 'glucose',
            show: recorded.has(D.glucose),
            card: (
                <ObservationCard
                    dataElement={D.glucose}
                    label={i18n.t('Blood glucose')}
                    unit="mmol/L"
                />
            ),
        },
        {
            key: 'haemoglobin',
            show: recorded.has(D.haemoglobin),
            card: (
                <ObservationCard
                    dataElement={D.haemoglobin}
                    label={i18n.t('Haemoglobin')}
                    unit="g/dL"
                />
            ),
        },
    ].filter(({ show }) => show)

    if (cards.length === 0) return null
    return (
        <section aria-labelledby={headingId} className="flex flex-col gap-3">
            <h2 id={headingId} className="m-0 text-lg font-semibold">
                {i18n.t('Measurements')}
            </h2>
            <ObservationsProvider trackedEntity={person} program={programId}>
                <div className="grid grid-cols-[repeat(auto-fill,minmax(17rem,1fr))] gap-3">
                    {cards.map(({ key, card }) => (
                        <div key={key} className="contents">
                            {card}
                        </div>
                    ))}
                </div>
            </ObservationsProvider>
        </section>
    )
}
