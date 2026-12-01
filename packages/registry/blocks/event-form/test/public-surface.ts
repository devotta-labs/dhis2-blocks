import { createElement } from 'react'
import type {
    EventFormCollected,
    EventFormController,
    EventFormHistory,
    EventFormOutlineState,
    EventFormOutlineSection,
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
    EventFormOutline,
    EventFormSummary,
    generateUid,
    jumpTo,
    IMPORT_PARAMS,
    OutlineLink,
    outlineBadges,
    reportIn,
    unplacedErrors,
    useCurrentAnchor,
    useEventFormController,
    useHeadingFocusMovesOn,
} from '../index'

export type SupportedEventFormTypes = [
    EventFormProps,
    EventFormSaved,
    EventFormCollected,
    EventFormController,
    EventFormHistory,
    EventFormOutlineState,
    EventFormOutlineSection,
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
/** A form under a page section's heading, whose host keeps its outline and values. */
export const outlinedForm = (
    props: EventFormProps,
    onOutlineChange: (outline: EventFormOutlineState) => void,
    onValuesChange: (values: Readonly<Record<string, string>>) => void
) =>
    createElement(EventForm, {
        ...props,
        headingLevel: 3,
        onOutlineChange,
        onValuesChange,
    })
/** A long form with its outline beside the fields. */
export const longForm = (props: EventFormProps) =>
    createElement(
        EventForm,
        props,
        createElement(EventFormOutline, { className: 'w-48' }),
        createElement(EventFormFields),
        createElement(EventFormActions)
    )
/** A form whose fields show on screen and whose summary prints, blank for a paper copy. */
export const printableForm = (
    props: EventFormProps,
    blank: boolean
) =>
    createElement(
        EventForm,
        props,
        createElement(EventFormFields),
        createElement(EventFormSummary, {
            blank,
            className: 'hidden print:block',
        })
    )
/** A host's own outline over headings it knows, marking the one in view and jumping to one. */
export const useHostOutline = (anchorIds: string[]) => {
    const current = useCurrentAnchor(anchorIds)
    useHeadingFocusMovesOn(anchorIds)
    return { current, jump: (anchorId: string) => jumpTo(anchorId) }
}
/** A host's own outline entry for a form's section, marked as the form's outline marks it. */
export const hostOutlineLink = (
    section: EventFormOutlineSection,
    current: string | undefined
) =>
    createElement(OutlineLink, {
        targetId: section.anchorId,
        current,
        badges: outlineBadges(section),
        children: section.name,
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
            newEventId: generateUid(),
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
