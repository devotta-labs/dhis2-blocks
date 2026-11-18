import i18n from '@dhis2/d2-i18n'
import { useMemo } from 'react'
import type { FormEvent, KeyboardEvent, ReactNode } from 'react'
import { ErrorAlert } from '@/components/dhis2/ui/alert'
import { cn } from '@/components/dhis2/ui/cn'
import { Skeleton } from '@/components/dhis2/ui/skeleton'
import { useProgramRuleContext } from '@/components/program-rules'
import type { RuleEventStatus } from '@/components/program-rules'
import type { MapTiles } from '@/components/location-map'
import { useEventForm } from '../hooks/useEventForm'
import type { EventFormController } from '../hooks/useEventFormController'
import { useEventFormData } from '../hooks/useEventFormData'
import type { EventFormData } from '../hooks/useEventFormData'
import { useFocusMovesOn } from '../hooks/useFocusMovesOn'
import type { EventFormOutlineState } from '../lib/outline'
import { EVENT_DATE, LOCATION } from '../lib/validate'
import { EventFormContext } from './context'
import { EventFormActions } from './EventFormActions'
import { EventFormFeedback } from './EventFormFeedback'
import { EventFormFields } from './EventFormFields'
import { EventFormNotes } from './EventFormNotes'
import type { EventFormHistory } from './FieldHistory'

export interface EventFormSaved {
    eventId: string
    status: RuleEventStatus
}

export interface EventFormProps {
    programId: string
    programStageId: string
    /** The org unit of a new event; an edit keeps the event's own. */
    orgUnitId: string
    /** The event to edit; without it the form creates one. */
    eventId?: string
    /** The id the form creates its event under, such as one the host already names; read when the form opens. A new one by default. */
    newEventId?: string
    enrollmentId?: string
    /**
     * An enrolment that does not exist on the server yet, such as one the host imports with this event: the event is
     * sent with its id, and the program rules see an enrolment with these dates. Nothing is fetched for it.
     */
    newEnrollment?: {
        enrollment: string
        enrolledAt: string
        occurredAt: string
    }
    trackedEntityId?: string
    /**
     * The event's date as a `YYYY-MM-DD` day, which the host owns: the form shows no date field, and the event carries
     * this day. Under a `controller` it dates a new or scheduled event; an event DHIS2 holds with a date keeps its own,
     * in its own date field.
     */
    occurredAt?: string
    /**
     * From `useEventFormController`: lets the host collect the validated event and send it itself, in one import with
     * other forms. The form then draws no Save, Complete or Reopen, and calls no `onSaved`; the host renders its own.
     */
    controller?: EventFormController
    /**
     * Whether the form says which rule changed what (`'markers'`, the default): a marker beside the label of each field a
     * rule set, made required or gave fewer options, and a list of the questions rules hid, each opening why. With
     * `'off'` the rules apply the same and the form says nothing of them.
     */
    blame?: 'markers' | 'off'
    /** How the form says a save succeeded: a short `Saved` by the buttons (`'status'`), or not at all (`'off'`), for a host that confirms its own way. */
    confirmSaved?: 'status' | 'off'
    /**
     * Each data element's earlier values, newest first, by data element id: a field with some has an `Earlier values`
     * button that opens them. The form fetches nothing for it.
     */
    history?: EventFormHistory
    onSaved?(saved: EventFormSaved): void
    /** Called when the form gains or loses unsaved changes. */
    onDirtyChange?(dirty: boolean): void
    /**
     * Called when the number of answers the rules alone changed since DHIS2 last saved the event changes, such as a
     * stored value a rule now sets otherwise or hides: 0 once there are none, or once the user changes anything.
     */
    onUnsavedRuleChanges?(count: number): void
    /**
     * Called with the form's sections and what each holds (rule messages, empty required fields, fields that held back
     * the last Save or Complete) once the form has loaded, then whenever that changes; never twice with an equal one.
     */
    onOutlineChange?(outline: EventFormOutlineState): void
    /**
     * Called with the form's values by data element id, as the rules settle them, once the form has loaded, then
     * whenever a committed value changes them; never per keystroke.
     */
    onValuesChange?(values: Readonly<Record<string, string>>): void
    /** The level of the section headings: 2 by default, under the page's `h1`; deeper under a heading of the host's. */
    headingLevel?: 2 | 3 | 4
    /**
     * How far a point may be from a point org unit, in kilometres, before the form warns that latitude and longitude
     * may be swapped. Without it the distance is said with no warning; a point is never held back for being far.
     */
    locationWarnKm?: number
    /**
     * The background of the location maps. Absent, OpenStreetMap's tiles, which tell OpenStreetMap the area being
     * looked at; give a server of your own to keep that inside, or `null` for no background.
     */
    mapTiles?: MapTiles | null
    className?: string
    /** The parts, placed; without them the fields, the feedback, the notes and the actions. */
    children?: ReactNode
}

type Ready = Extract<EventFormData, { status: 'ready' }>

const FormSkeleton = ({ className }: { className?: string }) => (
    <div
        role="status"
        className={cn('flex max-w-2xl flex-col gap-4', className)}
    >
        <span className="sr-only">{i18n.t('Loading the form')}</span>
        <Skeleton className="h-9 w-56" />
        <Skeleton className="h-9 w-full" />
        <Skeleton className="h-9 w-full" />
        <Skeleton className="h-9 w-full" />
    </div>
)

const ReadyForm = ({ props, data }: { props: EventFormProps; data: Ready }) => {
    const value = useEventForm(props, data)
    const { submit, form, formId } = value
    const controlIds = useMemo(
        () =>
            [
                EVENT_DATE,
                ...form.categories.map(({ id }) => id),
                ...(form.featureType === 'NONE' ? [] : [LOCATION]),
                ...form.sections.flatMap(({ fieldIds }) => fieldIds),
            ].map((fieldId) => `${formId}-${fieldId}`),
        [form, formId]
    )
    const focus = useFocusMovesOn(controlIds)
    if (value.rules.status === 'loading') {
        return <FormSkeleton className={props.className} />
    }
    return (
        <EventFormContext.Provider value={value}>
            {/* oxlint-disable-next-line jsx-a11y/no-noninteractive-element-interactions -- catches Enter from the fields inside, which are the controls */}
            <form
                ref={focus.ref}
                onFocus={focus.onFocus}
                onBlur={focus.onBlur}
                noValidate
                aria-busy={value.state.saving !== undefined}
                className={cn('flex max-w-2xl flex-col gap-6', props.className)}
                onSubmit={(event: FormEvent) => {
                    event.preventDefault()
                    submit('save')
                }}
                onKeyDown={(event: KeyboardEvent) => {
                    if (
                        event.key === 'Enter' &&
                        event.target instanceof HTMLInputElement
                    ) {
                        event.preventDefault()
                    }
                }}
            >
                {props.children ?? (
                    <>
                        <EventFormFields />
                        <EventFormFeedback />
                        <EventFormNotes />
                        <EventFormActions />
                    </>
                )}
            </form>
        </EventFormContext.Provider>
    )
}

const EventFormRoot = (props: EventFormProps) => {
    const data = useEventFormData(
        props.programId,
        props.programStageId,
        props.eventId,
        props.orgUnitId
    )
    useProgramRuleContext({
        programId: props.programId,
        programStageId: props.programStageId,
    })
    if (data.status === 'loading') {
        return <FormSkeleton className={props.className} />
    }
    if (data.status === 'error') {
        return (
            <ErrorAlert
                title={i18n.t('The form could not be loaded')}
                className={props.className}
            >
                {data.error.message}
            </ErrorAlert>
        )
    }
    return <ReadyForm props={props} data={data} />
}

/** Enters or edits one event of a program stage, with the stage's program rules applied, and saves it. */
export const EventForm = (props: EventFormProps) => (
    <EventFormRoot
        key={`${props.programId}/${props.programStageId}/${props.eventId ?? `new/${props.orgUnitId}/${props.newEnrollment?.enrollment ?? props.enrollmentId ?? ''}/${props.trackedEntityId ?? ''}`}`}
        {...props}
    />
)
