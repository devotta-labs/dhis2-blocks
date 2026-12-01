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
    /**
     * Makes the visit's heading a button that closes the visit to its heading and one line: its forms, how many flags,
     * Completed when every form is, and the next visit booked. The forms stay loaded while closed, so the line is true.
     */
    collapsible?: boolean
    /** Whether a collapsible visit starts open: `true` by default. */
    defaultOpen?: boolean
    /** Whether a collapsible visit is open, when the host holds it; with `onOpenChange`. */
    open?: boolean
    /** Told when the heading is pressed, with what the visit would become. */
    onOpenChange?(open: boolean): void
    /** The parts, placed; without them the header, the flags, the forms, what was booked and the empty state. */
    children?: ReactNode
    /** Classes for the visit's container, loading and failed too, which win over its own. */
    className?: string
}

const ViewerSkeleton = ({ className }: { className?: string }) => (
    <div role="status" className={cn('flex flex-col gap-4', className)}>
        <span className="sr-only">{i18n.t('Loading the visit')}</span>
        <Skeleton className="h-7 w-56" />
        <Skeleton className="h-24 w-full max-w-2xl" />
    </div>
)

const Ready = <Loaded,>({
    props,
    source,
    subject,
    loaded,
    notice,
    open,
    toggle,
}: {
    props: VisitViewerProps
    source: VisitSource<Loaded>
    subject: VisitSubject
    loaded: Loaded
    notice: string | undefined
    open: boolean
    toggle(): void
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
                collapsible: props.collapsible ?? false,
                open,
                toggle,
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
            props.collapsible,
            open,
            toggle,
        ]
    )
    const state = open ? 'open' : 'closed'
    return (
        <VisitViewerContext.Provider value={value}>
            <div
                data-slot="visit-viewer"
                data-state={props.collapsible ? state : undefined}
                className={cn('flex flex-col gap-4', props.className)}
            >
                {notice === undefined ? null : (
                    <Alert variant="warning">
                        <AlertDescription>{notice}</AlertDescription>
                    </Alert>
                )}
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
    const [openHeld, setOpenHeld] = useState(props.defaultOpen ?? true)
    const open = !props.collapsible || (props.open ?? openHeld)
    const { onOpenChange } = props
    const toggle = useCallback(() => {
        setOpenHeld(!open)
        onOpenChange?.(!open)
    }, [open, onOpenChange])
    if (load.status === 'failed') {
        return (
            <ErrorAlert
                title={i18n.t('The visit could not be loaded')}
                className={props.className}
            >
                {load.message}
            </ErrorAlert>
        )
    }
    if (load.status === 'loading') {
        return <ViewerSkeleton className={props.className} />
    }
    return (
        <Ready
            key={read.count}
            props={props}
            source={source}
            subject={subject}
            loaded={load.loaded}
            notice={load.notice}
            open={open}
            toggle={toggle}
        />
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
