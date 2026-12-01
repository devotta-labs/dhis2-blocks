import { addToIsoDay } from '@/components/dhis2-value-types'
import { storedDay } from '@/components/dhis2-value-display'
import type {
    NextVisit,
    RepeatStep,
    ScheduleAnchor,
    ScheduleFacts,
    ScheduleProgram,
    SequenceStep,
} from './types'

const OPEN = new Set(['SCHEDULE', 'OVERDUE'])
const day = (value?: string) => (value && storedDay(value)) || ''
const latest = (days: string[]) => days.sort().at(-1) || undefined

const recordedDays = (facts: ScheduleFacts, stage: string) => [
    ...facts.events
        .filter(
            (e) =>
                e.programStage === stage &&
                day(e.occurredAt) &&
                !OPEN.has(e.status)
        )
        .map((e) => day(e.occurredAt)),
    ...facts.forms
        .filter((f) => f.programStageId === stage)
        .map((f) => day(f.occurredAt)),
]

const anchorDay = (anchor: ScheduleAnchor, facts: ScheduleFacts) => {
    switch (anchor.from) {
        case 'enrollmentDate':
            return day(facts.enrollment.enrolledAt)
        case 'incidentDate':
            return day(facts.enrollment.occurredAt)
        case 'attribute':
            return day(
                facts.attributes.find((a) => a.attribute === anchor.attributeId)
                    ?.value
            )
        case 'event':
            return latest(recordedDays(facts, anchor.programStageId)) ?? ''
    }
}

const tomorrow = (facts: ScheduleFacts) =>
    addToIsoDay(facts.visitDate, { days: 1 }, facts.calendar)

const sequence = (
    steps: SequenceStep[],
    passed: 'skip' | 'catchUp',
    facts: ScheduleFacts
) => {
    const reached = (stage: string) =>
        recordedDays(facts, stage).length > 0 ||
        facts.events.some(
            (e) => e.programStage === stage && e.status === 'SKIPPED'
        )
    const lastReached = steps
        .map((s) => reached(s.programStageId))
        .lastIndexOf(true)
    const fromBirth = steps.findIndex(
        (s) =>
            s.anchor.from === 'event' &&
            recordedDays(facts, s.anchor.programStageId).length > 0
    )
    for (let i = Math.max(lastReached + 1, fromBirth); i < steps.length; i++) {
        const step = steps[i]
        const base = facts.visitDate && anchorDay(step.anchor, facts)
        if (!base) {
            return { kind: 'waiting', step } satisfies NextVisit
        }
        const date = addToIsoDay(base, step.after, facts.calendar)
        if (passed === 'skip') {
            if (date > facts.visitDate) {
                return {
                    kind: 'suggested',
                    step,
                    date,
                    reason: step.reason,
                } satisfies NextVisit
            }
            continue
        }
        const before = steps
            .slice(0, i)
            .map((s) => latest(recordedDays(facts, s.programStageId)))
            .filter(Boolean)
            .at(-1)
        const gap =
            before && step.minAfterPrevious
                ? addToIsoDay(before, step.minAfterPrevious, facts.calendar)
                : ''
        return {
            kind: 'suggested',
            step,
            date: [date, gap, tomorrow(facts)].sort().at(-1) ?? date,
            reason: step.reason,
        } satisfies NextVisit
    }
    return { kind: 'nothingNext' } satisfies NextVisit
}

const repeat = (step: RepeatStep, facts: ScheduleFacts) => {
    const stage = step.programStageId
    const form = facts.forms.filter((f) => f.programStageId === stage).at(-1)
    const counted = form
        ? facts.events.find((e) => e.event === form.eventId)
        : facts.events
              .filter(
                  (e) =>
                      e.programStage === stage &&
                      day(e.occurredAt) &&
                      !OPEN.has(e.status)
              )
              .sort((a, b) =>
                  day(a.occurredAt).localeCompare(day(b.occurredAt))
              )
              .at(-1)
    const base = day(form ? form.occurredAt : counted?.occurredAt)
    const { timing } = step
    const chosen =
        'byValue' in timing
            ? (() => {
                  const value =
                      form?.values?.[timing.dataElementId] ??
                      counted?.dataValues?.find(
                          (v) => v.dataElement === timing.dataElementId
                      )?.value
                  return value && Object.hasOwn(timing.byValue, value)
                      ? timing.byValue[value]
                      : timing.otherwise
              })()
            : timing
    if (!facts.visitDate || !base || !chosen) {
        return { kind: 'waiting', step } satisfies NextVisit
    }
    const date = addToIsoDay(base, chosen.after, facts.calendar)
    return {
        kind: 'suggested',
        step,
        date: date > facts.visitDate ? date : tomorrow(facts),
        reason: chosen.reason,
    } satisfies NextVisit
}

/** What Next visits suggests for one programme, from her record and the forms on the page. */
export const nextVisit = (program: ScheduleProgram, facts: ScheduleFacts) => {
    switch (program.kind) {
        case 'sequence':
            return sequence(program.steps, program.passed, facts)
        case 'repeat':
            return repeat(program.step, facts)
        case 'onRequest':
            return { kind: 'onRequest', step: program.step } satisfies NextVisit
    }
}
