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
import { cn } from '@/components/dhis2/ui/cn'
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

/**
 * Who she is at a glance: name, age and sex, clinic number, phone and village, and her allergies and long-term
 * conditions when she has any. `pinned` is the tighter one a visit keeps in view, without phone and village on a narrow
 * screen.
 */
export function PersonBanner({ pinned = false }: { pinned?: boolean }) {
    const aside = pinned ? 'max-md:hidden' : undefined
    return (
        <TrackedEntityBanner
            className={cn('bg-transparent px-0 py-3', pinned && 'py-2')}
        >
            <TrackedEntityName attributes={[A.FIRST_NAME, A.LAST_NAME]} />
            <TrackedEntityStatus />
            <TrackedEntityDate attribute={A.DOB} label={i18n.t('Born')} age />
            <TrackedEntityAttribute attribute={A.SEX} />
            <TrackedEntityAttribute
                attribute={A.CLINIC_NUMBER}
                label={i18n.t('Clinic number')}
            />
            <TrackedEntityAttribute attribute={A.PHONE} className={aside} />
            <TrackedEntityAttribute
                attribute={A.VILLAGE}
                label={i18n.t('Village')}
                className={aside}
            />
            <Cautions />
        </TrackedEntityBanner>
    )
}
