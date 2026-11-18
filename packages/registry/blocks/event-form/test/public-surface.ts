import { createElement } from 'react'
import type {
    EventFormCollected,
    EventFormController,
    EventFormHistory,
    EventFormProps,
    EventFormSaved,
    ImportReport,
    TrackerEventPayload,
    TrackerPayload,
} from '../index'
import {
    EventForm,
    EventFormActions,
    EventFormFeedback,
    EventFormFields,
    EventFormNotes,
    generateUid,
    IMPORT_PARAMS,
    reportIn,
    unplacedErrors,
    useEventFormController,
} from '../index'

export type SupportedEventFormTypes = [
    EventFormProps,
    EventFormSaved,
    EventFormCollected,
    EventFormController,
    EventFormHistory,
    ImportReport,
    TrackerEventPayload,
    TrackerPayload,
]

export const form = (props: EventFormProps) =>
    createElement(
        EventForm,
        props,
        createElement(EventFormFields),
        createElement(EventFormFeedback),
        createElement(EventFormNotes),
        createElement(EventFormActions)
    )
export const quietForm = (
    props: EventFormProps,
    onUnsavedRuleChanges: (count: number) => void
) =>
    createElement(EventForm, {
        ...props,
        blame: 'off',
        confirmSaved: 'off',
        locationWarnKm: 25,
        onUnsavedRuleChanges,
    })
/** A host that collects one form and sends it, under an enrolment it starts in the same import. */
export const useCollectedForm = (props: EventFormProps) => {
    const controller = useEventFormController()
    const enrollment = generateUid()
    return {
        element: createElement(EventForm, {
            ...props,
            controller,
            occurredAt: '2026-11-12',
            newEnrollment: {
                enrollment,
                enrolledAt: '2026-11-12',
                occurredAt: '2026-11-12',
            },
        }),
        send: () => {
            const collected = controller.collect('COMPLETED')
            const payload: TrackerPayload | undefined =
                collected.ok && collected.event !== undefined
                    ? { events: [collected.event] }
                    : undefined
            return { payload, params: IMPORT_PARAMS }
        },
        saved: () => controller.markSaved(),
        refused: (body: Parameters<typeof reportIn>[0]) => {
            const report = reportIn(body)
            if (report === undefined) {
                return []
            }
            controller.placeReport(report)
            controller.focusFirstError()
            return unplacedErrors(report, [])
        },
    }
}
