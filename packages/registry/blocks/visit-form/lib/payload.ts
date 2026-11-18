import type { TrackerEventPayload } from '@/components/event-form'
import type {
    EnrollmentPayload,
    NewEnrollment,
    ScheduledEventPayload,
} from './enrollment'

export interface VisitImportBody {
    enrollments?: EnrollmentPayload[]
    events: (TrackerEventPayload | ScheduledEventPayload)[]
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
