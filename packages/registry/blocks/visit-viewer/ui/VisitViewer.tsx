import i18n from '@dhis2/d2-i18n'
import { useCallback, useId, useMemo, useState } from 'react'
import type { ReactNode } from 'react'
import {
    Alert,
    AlertDescription,
    ErrorAlert,
} from '@/components/dhis2/ui/alert'
import { cn } from '@/components/dhis2/ui/cn'
import { Skeleton } from '@/components/dhis2/ui/skeleton'
import type { EventFormFlag } from '@/components/event-form'
import { createTrackerVisitSource } from '@/components/visit-form'
import type {
    VisitFormClient,
    VisitSource,
    VisitSubject,
} from '@/components/visit-form'
import { VisitViewerContext } from './context'
import type { VisitViewerContextValue } from './context'
import { VisitViewerBooked } from './VisitViewerBooked'
import { VisitViewerEmpty } from './VisitViewerEmpty'
import { VisitViewerFlags } from './VisitViewerFlags'
import { VisitViewerForms } from './VisitViewerForms'
import { VisitViewerHeader } from './VisitViewerHeader'

export interface VisitViewerProps {
    trackedEntityId: string
    /** The clinic: the visit is her events here, on `date`. */
    orgUnitId: string
    /** The visit's day, `YYYY-MM-DD`. */
    date: string
    /** What decides the visit's forms, as `VisitForm`'s; DHIS2's tracker by default. Read when the viewer opens. */
    source?: VisitSource
    /** The default source's reads of the person and the clinic's programmes; the default is app-runtime's engine. */
    client?: VisitFormClient
    /** The level of the visit's heading: 2 by default. Its forms are one deeper, and their sections one deeper again. */
    headingLevel?: 2 | 3
    /** The parts, placed; without them the header, the flags, the forms, what was booked and the empty state. */
    children?: ReactNode
    /** Classes for the loaded visit's container, which win over its own. */
    className?: string
}

const ViewerSkeleton = () => (
    <div role="status" className="flex max-w-2xl flex-col gap-4">
        <span className="sr-only">{i18n.t('Loading the visit')}</span>
        <Skeleton className="h-7 w-56" />
        <Skeleton className="h-24 w-full" />
    </div>
)

const Ready = <Loaded,>({
    props,
    source,
    subject,
    loaded,
}: {
    props: VisitViewerProps
    source: VisitSource<Loaded>
    subject: VisitSubject
    loaded: Loaded
}) => {
    const session = source.useSession(subject, loaded)
    const viewerId = useId()
    const [flags, setFlags] = useState<
        ReadonlyMap<string, readonly EventFormFlag[]>
    >(new Map())
    const reportFlags = useCallback(
        (key: string, reported: readonly EventFormFlag[] | undefined) =>
            setFlags((current) => {
                const next = new Map(current)
                if (reported === undefined) {
                    next.delete(key)
                } else {
                    next.set(key, reported)
                }
                return next
            }),
        []
    )
    const { entries, settings, reads } = session
    const saved = useMemo(
        () => entries.filter((entry) => entry.saved),
        [entries]
    )
    const record = reads?.visit.record
    const stored = useMemo(
        () =>
            new Map(
                saved.flatMap((entry) => {
                    const id = entry.eventId ?? entry.key
                    const event = record?.events.find(
                        ({ event: each }) => each === id
                    )
                    return event === undefined ? [] : [[entry.key, event]]
                })
            ),
        [saved, record]
    )
    const programs = reads?.visit.programs
    const value = useMemo(
        () =>
            ({
                date: props.date,
                settings,
                entries: saved,
                stored,
                record,
                programs: programs ?? [],
                headingLevel: props.headingLevel ?? 2,
                flags,
                reportFlags,
                viewerId,
            }) satisfies VisitViewerContextValue,
        [
            props.date,
            settings,
            saved,
            stored,
            record,
            programs,
            props.headingLevel,
            flags,
            reportFlags,
            viewerId,
        ]
    )
    return (
        <VisitViewerContext.Provider value={value}>
            <div
                data-slot="visit-viewer"
                className={cn('flex max-w-2xl flex-col gap-4', props.className)}
            >
                {props.children ?? (
                    <>
                        <VisitViewerHeader />
                        <VisitViewerFlags />
                        <VisitViewerForms />
                        <VisitViewerBooked />
                        <VisitViewerEmpty />
                    </>
                )}
            </div>
        </VisitViewerContext.Provider>
    )
}

const Root = (props: VisitViewerProps) => {
    const [source] = useState(
        () => props.source ?? createTrackerVisitSource({ client: props.client })
    )
    const subject: VisitSubject = {
        trackedEntityId: props.trackedEntityId,
        orgUnitId: props.orgUnitId,
        date: props.date,
    }
    const load = source.useLoad(subject)
    const loaded = load.status === 'ready' ? load.loaded : undefined
    const [read, setRead] = useState({ loaded, count: 0 })
    if (loaded !== undefined && loaded !== read.loaded) {
        setRead({ loaded, count: read.count + 1 })
    }
    if (load.status === 'failed') {
        return (
            <ErrorAlert title={i18n.t('The visit could not be loaded')}>
                {load.message}
            </ErrorAlert>
        )
    }
    if (load.status === 'loading') {
        return <ViewerSkeleton />
    }
    return (
        <>
            {load.notice === undefined ? null : (
                <Alert variant="warning">
                    <AlertDescription>{load.notice}</AlertDescription>
                </Alert>
            )}
            <Ready
                key={read.count}
                props={props}
                source={source}
                subject={subject}
                loaded={load.loaded}
            />
        </>
    )
}

/**
 * One visit of a person at a clinic, read: when, what the rules flag, each stored form as its summary, and what was
 * booked in the same sitting. It reads the visit through the same source as `VisitForm`, and changes nothing.
 */
export const VisitViewer = (props: VisitViewerProps) => (
    <Root
        key={`${props.trackedEntityId}/${props.orgUnitId}/${props.date}`}
        {...props}
    />
)
