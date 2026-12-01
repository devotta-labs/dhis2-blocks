import { useClinic } from '@/clinic/ClinicGate'
import { useSearchParams } from 'react-router-dom'

/** The clinic a visit is at: the address's `clinic` when it names one, else the clinic chosen in the app bar. */
export function useVisitClinic() {
    const chosen = useClinic()
    const [params] = useSearchParams()
    const named = params.get('clinic')
    return {
        orgUnitId: named === null || named === '' ? chosen.id : named,
        named: named ?? undefined,
    }
}
