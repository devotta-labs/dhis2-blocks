import { useEffect, useMemo, useRef } from 'react'
import type { MutableRefObject } from 'react'
import type { RuleEventStatus, RuleOutcome } from '@/components/program-rules'
import { isDirty, storedNow, toSend } from '../lib/formState'
import type { FormAction, FormState } from '../lib/formState'
import type { ImportReport } from '../lib/importReport'
import type { Values } from '../lib/metadata'
import { sentStatus } from '../lib/payload'
import type { TrackerEventPayload, TrackerPayload } from '../lib/payload'
import type { Attempt, Validation } from '../lib/validate'

export type EventFormCollected =
    | {
          ok: true
          eventId: string
          event: TrackerEventPayload
          /** Whether the form holds anything DHIS2 does not, its status included: always for an event not yet saved. */
          changed: boolean
          /** What a completed event would be asked about; empty unless `collect` was given `'COMPLETED'`. */
          warnings: string[]
      }
    /** A form nothing can be entered in: a locked event, or a stage the user cannot write. It has nothing to send. */
    | {
          ok: true
          eventId: string
          event?: undefined
          changed: false
          warnings: []
      }
    | {
          ok: false
          /**
           * `blocked`: a field must be fixed; `loading`: the rules are not ready; `saving`: a save the form started on its
           * own, before it was given the controller, is still in flight (under a controller it starts none); `unbound`:
           * no form is mounted.
           */
          reason: 'blocked' | 'loading' | 'saving' | 'unbound'
      }

/**
 * Lets a host take the validated event instead of the form sending it: a host that sends several forms in one import.
 */
export interface EventFormController {
    /**
     * Checks the form as Save, or with `'COMPLETED'` as Complete, does, showing what blocks it, and returns the event
     * Save would send, without sending it. Not ok while a field blocks, or while no form is bound.
     */
    collect(status?: 'COMPLETED'): EventFormCollected
    /**
     * Puts the errors of a refused import that name this form's event on the fields they name. Errors of other events
     * are left to their forms; `unplacedErrors` gives the host those no form owns.
     */
    placeReport(report: ImportReport): void
    /** Takes what `collect` returned as saved: the form is no longer changed, and says nothing. */
    markSaved(): void
    /** Puts focus in the first field that blocked the last `collect`. */
    focusFirstError(): void
}

interface Slot {
    current?: EventFormController
}

// The form a controller is bound to, by the controller, so the controller stays a plain object of four methods.
const slots = new WeakMap<EventFormController, Slot>()

const UNBOUND = { ok: false, reason: 'unbound' } as const

/** A stable controller to pass to `EventForm`; calls on it do nothing until the form is mounted. */
export const useEventFormController = (): EventFormController =>
    useMemo(() => {
        const slot: Slot = {}
        const controller: EventFormController = {
            collect: (status) => slot.current?.collect(status) ?? UNBOUND,
            placeReport: (report) => slot.current?.placeReport(report),
            markSaved: () => slot.current?.markSaved(),
            focusFirstError: () => slot.current?.focusFirstError(),
        }
        slots.set(controller, slot)
        return controller
    }, [])

interface Sent {
    state: FormState
    effective: Values
    status: RuleEventStatus
}

/** What the form gives its controller to work with. */
interface Parts {
    formId: string
    latest: MutableRefObject<FormState>
    inDhis2: MutableRefObject<boolean>
    dispatch(action: FormAction): void
    /** Validates as an attempt does and shows the result, or says why the form cannot be sent. */
    check(attempt: Attempt):
        | { reason: 'readOnly' | 'saving' | 'loading' }
        | {
              current: FormState
              now: RuleOutcome
              validation: Validation
              blocked: boolean
          }
    payloadFor(
        current: FormState,
        sent: ReturnType<typeof toSend>
    ): TrackerPayload
    /** A refused import as the action that puts its errors on the fields they name. */
    failure(
        now: RuleOutcome,
        sent: Values,
        reason: string | undefined,
        report: ImportReport | undefined
    ): FormAction
    /** The rules' outcome for what the form holds now. */
    rulesNow(): RuleOutcome | undefined
}

/** Binds a host's controller to this form, as of its last render, and unbinds it when the form goes. */
export const useBoundController = (
    controller: EventFormController | undefined,
    {
        formId,
        latest,
        inDhis2,
        dispatch,
        check,
        payloadFor,
        failure,
        rulesNow,
    }: Parts
) => {
    // What `collect` last returned, as it was, which `markSaved` takes as saved: edits made while the import is in
    // flight are not in it, so they stay unsaved.
    const sent = useRef<Sent | undefined>(undefined)
    const bound: EventFormController = {
        collect: (status) => {
            sent.current = undefined
            dispatch({ type: 'collected' })
            const attempt = status === 'COMPLETED' ? 'complete' : 'save'
            const checked = check(attempt)
            if ('reason' in checked) {
                return checked.reason === 'readOnly'
                    ? {
                          ok: true,
                          eventId: latest.current.eventId,
                          changed: false,
                          warnings: [],
                      }
                    : { ok: false, reason: checked.reason }
            }
            if (checked.blocked) {
                return { ok: false, reason: 'blocked' }
            }
            const { current, now, validation } = checked
            const sending = toSend(current, attempt, now.effective)
            const event = payloadFor(current, sending).events[0]
            sent.current = {
                state: current,
                effective: now.effective,
                status: event.status,
            }
            return {
                ok: true,
                eventId: current.eventId,
                event,
                // Complete on a saved form changes only its status.
                changed:
                    !inDhis2.current ||
                    isDirty(current) ||
                    event.status !== sentStatus(current.status),
                warnings:
                    attempt === 'complete'
                        ? [...validation.warningsOnComplete]
                        : [],
            }
        },
        placeReport: (report) => {
            const now = rulesNow()
            if (now === undefined) {
                return
            }
            const { eventId } = latest.current
            dispatch(
                failure(
                    now,
                    sent.current?.effective ?? now.effective,
                    undefined,
                    {
                        ...report,
                        validationReport: {
                            errorReports:
                                report.validationReport.errorReports.filter(
                                    ({ uid }) => uid === eventId
                                ),
                        },
                    }
                )
            )
        },
        markSaved: () => {
            const taken = sent.current
            sent.current = undefined
            if (taken !== undefined) {
                inDhis2.current = true
                dispatch({
                    type: 'saved',
                    status: taken.status,
                    effective: taken.effective,
                    storedAt: storedNow(),
                    sent: taken.state,
                })
            }
        },
        focusFirstError: () => {
            const first = latest.current.summary?.invalid[0]
            if (first !== undefined) {
                document.getElementById(`${formId}-${first.fieldId}`)?.focus()
            }
        },
    }
    useEffect(() => {
        const slot =
            controller === undefined ? undefined : slots.get(controller)
        if (slot === undefined) {
            return undefined
        }
        slot.current = bound
        return () => {
            slot.current = undefined
        }
    })
}
