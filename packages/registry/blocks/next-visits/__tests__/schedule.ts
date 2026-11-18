import type {
    ScheduleProgram,
    VisitSchedule,
} from '@/components/visit-schedule'
import {
    CHILD,
    FOLLOW_UP,
    MALARIA,
    MALARIA_REVIEW,
    MALARIA_TEST,
    NOTE,
    NUTRITION,
    NUTRITION_CHECK,
} from '../../visit-form/__tests__/serve'

const malaria: ScheduleProgram = {
    programId: MALARIA,
    kind: 'sequence',
    passed: 'skip',
    offerClose: true,
    steps: [
        {
            programStageId: MALARIA_TEST,
            label: 'Malaria test',
            anchor: { from: 'incidentDate' },
            after: { days: 0 },
            reason: 'on the day',
        },
        {
            programStageId: MALARIA_REVIEW,
            label: 'Malaria review',
            anchor: { from: 'incidentDate' },
            after: { days: 14 },
            reason: '2 weeks',
        },
    ],
}

const nutrition: ScheduleProgram = {
    programId: NUTRITION,
    kind: 'repeat',
    step: {
        programStageId: NUTRITION_CHECK,
        label: 'Nutrition check',
        timing: {
            dataElementId: NOTE,
            byValue: { high: { after: { months: 1 }, reason: 'in a month' } },
            otherwise: { after: { days: 14 }, reason: 'in 2 weeks' },
        },
    },
}

const child: ScheduleProgram = {
    programId: CHILD,
    kind: 'onRequest',
    step: {
        programStageId: FOLLOW_UP,
        label: 'Check-up follow-up',
        reason: 'Asked for',
    },
}

/** Child health as a sequence of one Follow-up a week after she enrolled (2026-01-17), which a later visit has passed. */
const closingChild: ScheduleProgram = {
    programId: CHILD,
    kind: 'sequence',
    passed: 'skip',
    offerClose: true,
    steps: [
        {
            programStageId: FOLLOW_UP,
            label: 'Follow-up',
            anchor: { from: 'enrollmentDate' },
            after: { days: 7 },
            reason: '1 week',
        },
    ],
}

/** Over `visit-form`'s test programmes, in this order. */
export const SCHEDULE: VisitSchedule = { programs: [malaria, nutrition, child] }

/** With Child health closing once its one step has passed. */
export const CLOSING: VisitSchedule = {
    programs: [malaria, nutrition, closingChild],
}
