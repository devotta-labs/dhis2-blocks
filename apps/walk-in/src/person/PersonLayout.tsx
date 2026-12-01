import { programId } from '@/clinic/catalogue'
import {
    TrackedEntityHeaderProvider,
    useTrackedEntityHeader,
} from '@/components/tracked-entity-header'
import { cn } from '@/components/dhis2/ui/cn'
import { Column } from '@/frame/Column'
import { RouteProblem } from '@/frame/RouteProblem'
import { paths } from '@/paths'
import i18n from '@dhis2/d2-i18n'
import { useEffect, useRef } from 'react'
import { IconArrowLeft16 } from '@dhis2/ui-icons'
import {
    Link,
    Outlet,
    useMatch,
    useOutletContext,
    useParams,
} from 'react-router-dom'
import { PersonBanner } from './PersonBanner'

/** The person the page is about, for her page and her visits below the banner. */
export const usePerson = () => useOutletContext<string>()

function WhenReady({ trackedEntity }: { trackedEntity: string }) {
    const { status } = useTrackedEntityHeader()
    return status === 'ready' ? <Outlet context={trackedEntity} /> : null
}

function usePanelHeight(pinned: boolean, person: string | undefined) {
    const panel = useRef<HTMLDivElement>(null)
    useEffect(() => {
        const element = panel.current
        const root = document.documentElement
        if (!pinned || element === null) return undefined
        const observer = new ResizeObserver(() => {
            root.style.setProperty(
                '--person-panel',
                `${element.offsetHeight}px`
            )
        })
        observer.observe(element)
        return () => {
            observer.disconnect()
            root.style.removeProperty('--person-panel')
        }
    }, [pinned, person])
    return panel
}

/** Her banner as a panel across the page, above her page or one of her visits, with the way back to her page from a visit. */
export function PersonLayout() {
    const { id } = useParams()
    const herPage = useMatch(paths.person(':id'))
    const panel = usePanelHeight(herPage === null, id)
    if (id === undefined) return <RouteProblem missing />
    return (
        <TrackedEntityHeaderProvider
            key={id}
            trackedEntity={id}
            program={programId}
        >
            <div
                ref={panel}
                data-pinned-person={herPage === null ? '' : undefined}
                className={cn(
                    'border-b border-dhis2-border-strong bg-dhis2-background print:border-0',
                    herPage === null && 'sticky top-0 z-20 print:static'
                )}
            >
                <div className="mx-auto w-full max-w-6xl px-4 print:px-0">
                    {herPage === null ? (
                        <Link
                            to={paths.person(id)}
                            className="-mb-1 flex w-fit items-center gap-1 rounded-dhis2-md pt-2 text-sm font-medium text-dhis2-primary no-underline hover:underline focus-visible:outline-3 focus-visible:outline-dhis2-ring print:hidden"
                        >
                            <IconArrowLeft16 />
                            {i18n.t('Back to person')}
                        </Link>
                    ) : null}
                    <PersonBanner pinned={herPage === null} />
                </div>
            </div>
            <Column>
                <WhenReady trackedEntity={id} />
            </Column>
        </TrackedEntityHeaderProvider>
    )
}
