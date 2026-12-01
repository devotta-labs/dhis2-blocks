import { attributeIds } from '@/clinic/catalogue'
import {
    TrackedEntityAttribute,
    TrackedEntityBanner,
    TrackedEntityDate,
    TrackedEntityFacts,
    TrackedEntityName,
    TrackedEntityStatus,
    useTrackedEntityHeader,
} from '@/components/tracked-entity-header'
import i18n from '@dhis2/d2-i18n'

const A = attributeIds

function Cautions() {
    const header = useTrackedEntityHeader()
    if (header.status !== 'ready') return null
    const shown = [A.ALLERGIES, A.CONDITIONS].filter(
        (attribute) =>
            (header.trackedEntity.values.get(attribute) ?? '').trim() !== ''
    )
    if (shown.length === 0) return null
    return (
        <TrackedEntityFacts className="ms-0 mt-1 w-fit rounded-dhis2-md border border-dhis2-warning-border bg-dhis2-warning-subtle px-3 py-1.5">
            {shown.map((attribute) => (
                <TrackedEntityAttribute key={attribute} attribute={attribute} />
            ))}
        </TrackedEntityFacts>
    )
}

/** Who she is at a glance: name, age and sex, clinic number, phone and village, and her allergies and long-term conditions when she has any. */
export function PersonBanner() {
    return (
        <TrackedEntityBanner className="rounded-dhis2-md border border-dhis2-border-strong px-5 py-4 print:border-0 print:px-0">
            <TrackedEntityName attributes={[A.FIRST_NAME, A.LAST_NAME]} />
            <TrackedEntityStatus />
            <TrackedEntityDate attribute={A.DOB} label={i18n.t('Born')} age />
            <TrackedEntityAttribute attribute={A.SEX} />
            <TrackedEntityAttribute
                attribute={A.CLINIC_NUMBER}
                label={i18n.t('Clinic number')}
            />
            <TrackedEntityAttribute attribute={A.PHONE} />
            <TrackedEntityAttribute
                attribute={A.VILLAGE}
                label={i18n.t('Village')}
            />
            <Cautions />
        </TrackedEntityBanner>
    )
}
