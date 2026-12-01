import i18n from '@dhis2/d2-i18n'
import { useState } from 'react'
import type { ReactNode } from 'react'
import {
    Alert,
    AlertDescription,
    ErrorAlert,
} from '@/components/dhis2/ui/alert'
import { cn } from '@/components/dhis2/ui/cn'
import { Skeleton } from '@/components/dhis2/ui/skeleton'
import type { EventFormHistory } from '@/components/event-form'
import type { VisitFormClient } from '../api/client'
import { createTrackerVisitSource } from '../source/tracker'
import type { VisitSource, VisitSubject } from '../source/types'
import type { VisitFormNoteFor } from './context'
import { VisitFormValuesContext } from './contributions'
import { VisitFormContext } from './context'
import { useVisitForm } from './useVisitForm'
import { VisitFormActions } from './VisitFormActions'
import { VisitFormAdd } from './VisitFormAdd'
import { VisitFormDate } from './VisitFormDate'
import { VisitFormFeedback } from './VisitFormFeedback'
import { VisitFormForms } from './VisitFormForms'
import { VisitFormNext } from './VisitFormNext'
import { VisitFormStatus } from './VisitFormStatus'

export interface VisitFormSaved {
    /** The visit's events DHIS2 saved, and the parts', without the ones scheduled with a new enrolment. */
    eventIds: string[]
    /** The enrolments the save started, and those the parts sent. */
    enrollmentIds: string[]
}

export interface VisitFormProps {
    trackedEntityId: string
    /** The clinic: the visit's events are hers here, on `date`. */
    orgUnitId: string
    /** The visit's day, `YYYY-MM-DD`, which the host owns: the date new forms take. A saved form keeps its own. */
    date: string
    /** Called when the visit date is changed; without it the date is fixed. The forms on the page stay. */
    onDateChange?(date: string): void
    /** A scheduled event of hers whose form is added when the visit opens. */
    addEventId?: string
    /** Keeps a stage out of the add menu and `addStage`; a scheduled event in it is still added by `addEventId` and `addScheduled`. */
    offerStage?(stage: { programId: string; programStageId: string }): boolean
    /** A form's earlier values, for `EventForm`'s `history`. A new form's `eventId` is the one its event is created under. */
    history?(programId: string, eventId: string): EventFormHistory
    /** Content placed beside a form's heading and read with it, such as how late the form is. */
    formNote?(form: VisitFormNoteFor): ReactNode
    /** Who and where, printed at the top of each printed sheet, such as her name and the clinic. */
    printHeader?: ReactNode
    /** Called after DHIS2 has saved the visit. */
    onSaved?(saved: VisitFormSaved): void
    /** Called when the visit gains or loses changes it has not saved. */
    onDirtyChange?(dirty: boolean): void
    /** Called by the footer's Cancel, which shows only with it; leaving, and asking about changes, is the host's. */
    onCancel?(): void
    /** What decides the visit's forms and saves them; DHIS2's tracker by default. Read when the visit opens. */
    source?: VisitSource
    /** The default source's reads of the person and the clinic's programmes; the default is app-runtime's engine. */
    client?: VisitFormClient
    /** The parts, placed; without them the date, the forms, the add menu, the feedback and the actions. */
    children?: ReactNode
    /** Classes for the loaded visit's container, which win over its own, such as to fill a pane. */
    className?: string
}

const VisitSkeleton = () => (
    <div role="status" className="flex max-w-2xl flex-col gap-4">
        <span className="sr-only">{i18n.t('Loading the visit')}</span>
        <Skeleton className="h-9 w-56" />
        <Skeleton className="h-9 w-full" />
    </div>
)

const Ready = <Loaded,>({
    props,
    source,
    subject,
    loaded,
}: {
    props: VisitFormProps
    source: VisitSource<Loaded>
    subject: VisitSubject
    loaded: Loaded
}) => {
    const session = source.useSession(subject, loaded)
    const value = useVisitForm(props, session)
    return (
        <VisitFormContext.Provider value={value}>
            <VisitFormValuesContext.Provider value={value.values}>
                <div
                    className={cn(
                        'group/visit flex max-w-2xl flex-col gap-6',
                        props.className
                    )}
                >
                    {props.children ?? (
                        <>
                            <VisitFormDate />
                            <VisitFormForms />
                            <VisitFormAdd />
                            <VisitFormFeedback />
                            <VisitFormActions>
                                <VisitFormStatus />
                                <VisitFormNext />
                            </VisitFormActions>
                        </>
                    )}
                </div>
            </VisitFormValuesContext.Provider>
        </VisitFormContext.Provider>
    )
}

const Root = (props: VisitFormProps) => {
    const [sourceAtOpen] = useState(
        () => props.source ?? createTrackerVisitSource({ client: props.client })
    )
    const subject: VisitSubject = {
        trackedEntityId: props.trackedEntityId,
        orgUnitId: props.orgUnitId,
        date: props.date,
        addEventId: props.addEventId,
        offerStage: props.offerStage,
    }
    const load = sourceAtOpen.useLoad(subject)
    if (load.status === 'failed') {
        return (
            <ErrorAlert title={i18n.t('The visit could not be loaded')}>
                {load.message}
            </ErrorAlert>
        )
    }
    if (load.status === 'loading') {
        return <VisitSkeleton />
    }
    return (
        <>
            {load.notice === undefined ? null : (
                <Alert variant="warning">
                    <AlertDescription>{load.notice}</AlertDescription>
                </Alert>
            )}
            <Ready
                props={props}
                source={sourceAtOpen}
                subject={subject}
                loaded={load.loaded}
            />
        </>
    )
}

/**
 * Records one visit of a person at a clinic: event forms from any of her programmes, stacked, saved with one Save in
 * one tracker import, which also starts her care in a programme she is not in.
 */
export const VisitForm = (props: VisitFormProps) => (
    <Root key={`${props.trackedEntityId}/${props.orgUnitId}`} {...props} />
)
