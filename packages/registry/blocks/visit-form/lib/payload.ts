import type { TrackerEventPayload } from '@/components/event-form'
import type {
    NewEnrollment,
    ScheduledEventPayload,
    TrackerEnrollmentPayload,
} from './enrollment'

/** An event in the visit's import: one a form records, or one scheduled or skipped. */
export type VisitEventPayload = TrackerEventPayload | ScheduledEventPayload

export interface VisitImportBody {
    enrollments?: TrackerEnrollmentPayload[]
    events: VisitEventPayload[]
}

/** The visit's one import body: the new enrolments, the events they schedule and the visit's events. */
export const visitPayload = (parts: {
    enrollments: readonly NewEnrollment[]
    events: readonly TrackerEventPayload[]
}): VisitImportBody => {
    const enrollments = parts.enrollments.map((e) => e.enrollment)
    return {
        ...(enrollments.length > 0 && { enrollments }),
        events: [
            ...parts.enrollments.flatMap((e) => e.scheduled),
            ...parts.events,
        ],
    }
}
