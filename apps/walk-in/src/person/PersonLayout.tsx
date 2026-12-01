import { programId } from '@/clinic/catalogue'
import {
    TrackedEntityHeaderProvider,
    useTrackedEntityHeader,
} from '@/components/tracked-entity-header'
import { RouteProblem } from '@/frame/RouteProblem'
import { Outlet, useOutletContext, useParams } from 'react-router-dom'
import { PersonBanner } from './PersonBanner'

/** The person the page is about, for her page and her visits below the banner. */
export const usePerson = () => useOutletContext<string>()

function WhenReady({ trackedEntity }: { trackedEntity: string }) {
    const { status } = useTrackedEntityHeader()
    return status === 'ready' ? <Outlet context={trackedEntity} /> : null
}

/** Her banner above her page or one of her visits. */
export function PersonLayout() {
    const { id } = useParams()
    if (id === undefined) return <RouteProblem missing />
    return (
        <TrackedEntityHeaderProvider
            key={id}
            trackedEntity={id}
            program={programId}
        >
            <div className="flex flex-col gap-6">
                <PersonBanner />
                <WhenReady trackedEntity={id} />
            </div>
        </TrackedEntityHeaderProvider>
    )
}
