import { useDataEngine } from '@dhis2/app-runtime'
import i18n from '@dhis2/d2-i18n'
import { useQuery } from '@tanstack/react-query'
import { useMemo, useState } from 'react'
import type { ReactNode } from 'react'
import {
    Alert,
    AlertDescription,
    ErrorAlert,
} from '@/components/dhis2/ui/alert'
import { cn } from '@/components/dhis2/ui/cn'
import { Skeleton } from '@/components/dhis2/ui/skeleton'
import type { EventFormHistory } from '@/components/event-form'
import { createVisitFormClient } from '../api/client'
import type { DataEngineLike, VisitFormClient } from '../api/client'
import type { PersonRecord } from '../api/types'
import type { VisitFormNoteFor } from './context'
import { visitRecord } from '../lib/record'
import {
    personRecordQueryOptions,
    visitProgramsQueryOptions,
    visitSettingsQueryOptions,
} from '../api/queries'
import { VisitFormValuesContext } from './contributions'
import { VisitFormContext } from './context'
import { useVisitForm } from './useVisitForm'
import type { VisitLoaded } from './useVisitForm'
import { VisitFormActions } from './VisitFormActions'
import { VisitFormAdd } from './VisitFormAdd'
import { VisitFormDate } from './VisitFormDate'
import { VisitFormFeedback } from './VisitFormFeedback'
import { VisitFormForms } from './VisitFormForms'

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
    /** Called after DHIS2 has saved the visit. */
    onSaved?(saved: VisitFormSaved): void
    /** Called when the visit gains or loses changes it has not saved. */
    onDirtyChange?(dirty: boolean): void
    /** Called by the footer's Cancel, which shows only with it; leaving, and asking about changes, is the host's. */
    onCancel?(): void
    /** Reads the person and the clinic's programmes; the default is app-runtime's engine. */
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

const Ready = ({
    props,
    loaded,
}: {
    props: VisitFormProps
    loaded: VisitLoaded
}) => {
    const value = useVisitForm(props, loaded)
    return (
        <VisitFormContext.Provider value={value}>
            <VisitFormValuesContext.Provider value={value.values}>
                <div
                    className={cn(
                        'flex max-w-2xl flex-col gap-6',
                        props.className
                    )}
                >
                    {props.children ?? (
                        <>
                            <VisitFormDate />
                            <VisitFormForms />
                            <VisitFormAdd />
                            <VisitFormFeedback />
                            <VisitFormActions />
                        </>
                    )}
                </div>
            </VisitFormValuesContext.Provider>
        </VisitFormContext.Provider>
    )
}

const Root = (props: VisitFormProps) => {
    const engine = useDataEngine()
    const client = useMemo(
        () =>
            props.client ??
            createVisitFormClient({
                query: (query, options) =>
                    // SAFETY: the visit form's query is app-runtime's data-query shape, and the client validates every response with its schema.
                    engine.query(
                        query as Parameters<typeof engine.query>[0],
                        options
                    ) as ReturnType<DataEngineLike['query']>,
            }),
        [props.client, engine]
    )
    const settings = useQuery(visitSettingsQueryOptions(client))
    const programs = useQuery(
        visitProgramsQueryOptions(client, props.orgUnitId)
    )
    const record = useQuery(
        personRecordQueryOptions(client, props.trackedEntityId)
    )
    // Only programmes of her tracked entity type can hold her.
    const hers = useMemo(
        () =>
            programs.data?.filter(
                ({ trackedEntityType }) =>
                    trackedEntityType === record.data?.trackedEntityType
            ),
        [programs.data, record.data?.trackedEntityType]
    )
    // The record the visit stands on, and the read it came from: a programme a later read misses keeps its events.
    const [held, setHeld] = useState<{
        read: PersonRecord
        record: PersonRecord
    }>()
    if (
        record.data !== undefined &&
        hers !== undefined &&
        record.data !== held?.read
    ) {
        const next = visitRecord(
            held?.record,
            record.data,
            hers.map(({ id }) => id)
        )
        if (next !== undefined) {
            setHeld({ read: record.data, record: next })
        }
    }
    // The visit's programmes the latest read could not read.
    const unread =
        record.data === undefined || hers === undefined
            ? []
            : hers.filter(({ id }) => record.data.unavailable.includes(id))
    const unreadNames = unread.map(({ name }) => name).join(', ')
    // Only a load that never brought data fails.
    const error = [settings, programs, record].find(
        ({ isLoadingError }) => isLoadingError
    )?.error
    if (error) {
        return (
            <ErrorAlert title={i18n.t('The visit could not be loaded')}>
                {error.message}
            </ErrorAlert>
        )
    }
    if (held === undefined && unread.length > 0) {
        return (
            <ErrorAlert title={i18n.t('The visit could not be loaded')}>
                {i18n.t('Her forms in {{programs}} could not be read.', {
                    programs: unreadNames,
                    interpolation: { escapeValue: false },
                })}
            </ErrorAlert>
        )
    }
    if (settings.data === undefined || hers === undefined || !held) {
        return <VisitSkeleton />
    }
    return (
        <>
            {unread.length > 0 && (
                <Alert variant="warning">
                    <AlertDescription>
                        {i18n.t(
                            'Her forms in {{programs}} could not be read again, so they may be out of date.',
                            {
                                programs: unreadNames,
                                interpolation: { escapeValue: false },
                            }
                        )}
                    </AlertDescription>
                </Alert>
            )}
            <Ready
                props={props}
                loaded={{
                    settings: settings.data,
                    programs: hers,
                    record: held.record,
                }}
            />
        </>
    )
}

/**
 * Records one visit of a person at a clinic: event forms from any of her programmes, stacked, saved with one Save in
 * one tracker import, which also starts her care in a programme she is not in.
 */
export const VisitForm = (props: VisitFormProps) => (
    // A visit per person and clinic: another starts afresh.
    <Root key={`${props.trackedEntityId}/${props.orgUnitId}`} {...props} />
)
